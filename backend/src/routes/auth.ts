import { Hono, type Context } from "hono";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { eq, and, lt, sql } from "drizzle-orm";
import { googleLoginLimiter, forgotPasswordLimiter, resetPasswordLimiter, resendVerificationLimiter, loginLimiter, registerLimiter, userLimiter } from "../middleware/limiters.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../lib/mailer.js";
import { logger } from "../lib/logger.js";
import { findUserByEmail } from "../lib/domain/finders.js";
import { authMiddleware, SUSPENDED_MESSAGE } from "../middleware/auth.js";
import { DEMO_SESSION_MS } from "../lib/domain/demo.js";
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  resendVerificationSchema,
  verifyEmailSchema,
  googleSignInSchema,
} from "../lib/validation.js";
import { parseJsonBody } from "../lib/http.js";
import { endSession, revokeSession, startSession } from "../lib/session.js";
import { hashLinkToken, newLinkToken } from "../lib/linkTokens.js";
import { burnTimeForUnknownAccount, hashPassword, needsRehash, verifyPassword } from "../lib/passwords.js";
import { removeAllSubscriptions } from "../lib/notifications/push.js";
import { TERMS_VERSION } from "../lib/legal.js";
import { verifyGoogleCredential } from "../lib/googleToken.js";
import { env } from "../env.js";
import crypto from "crypto";

export const authRoutes = new Hono();

// Matches the 24-hour expiry the frontend already tells users about on the
// verification-failed screen — previously there was no actual expiry check,
// so an old or leaked verification link worked forever.
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

// --- Register ---
authRoutes.post("/register", registerLimiter, async (c) => {
  const parsed = await parseJsonBody(c, registerSchema);
  if (!parsed.ok) return parsed.response;

  const { name, email, password, phone } = parsed.data;
  const terms = { termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION };

  const existing = await findUserByEmail(email);

  // An unverified signup whose token has expired never got cleaned up yet
  // (the daily cleanup job may not have run) — treat it as reclaimable
  // rather than permanently squatting the email address.
  const reclaimable =
    existing &&
    !existing.emailVerified &&
    existing.verificationTokenExpiry !== null &&
    existing.verificationTokenExpiry < new Date();

  if (existing && !reclaimable) {
    return c.json({ error: "Email already registered" }, 409);
  }

  const passwordHash = await hashPassword(password);
  // The email gets the token; the database keeps only its hash.
  const { token: verificationLinkToken, hash: verificationToken } = newLinkToken();
  const verificationTokenExpiry = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

  let newUser;
  if (reclaimable) {
    // Conditional update guarded on the same expired/unverified state we
    // just checked — if another request reclaimed or verified this row in
    // between, zero rows match and we report the email as taken instead of
    // silently overwriting a now-live account.
    const [updated] = await db
      .update(users)
      .set({ name, passwordHash, phone, verificationToken, verificationTokenExpiry, ...terms })
      .where(
        and(
          eq(users.id, existing.id),
          eq(users.emailVerified, false),
          lt(users.verificationTokenExpiry, new Date())
        )
      )
      .returning({ id: users.id, name: users.name, email: users.email });

    if (!updated) {
      return c.json({ error: "Email already registered" }, 409);
    }
    newUser = updated;
  } else {
    try {
      [newUser] = await db
        .insert(users)
        .values({ name, email, passwordHash, phone, verificationToken, verificationTokenExpiry, ...terms })
        .returning({ id: users.id, name: users.name, email: users.email });
    } catch (err: any) {
      // Unique-violation: two concurrent registrations raced past the
      // "existing" check above for the same email. drizzle-orm 0.45's
      // postgres-js driver wraps the raw driver error in a
      // DrizzleQueryError with the original PostgresError on `.cause`, so
      // the unique-violation code has to be checked on both.
      if (err?.code === "23505" || err?.cause?.code === "23505") {
        return c.json({ error: "Email already registered" }, 409);
      }
      throw err;
    }
  }

  // Send verification email — fire and forget
  sendVerificationEmail(email, verificationLinkToken)
    .catch((err) => logger.error({ err, userId: newUser.id }, "Verification email failed"));

  return c.json({
    message: "Account created. Please check your email to verify your account.",
    user: newUser,
  }, 201);
});

// --- Login ---
authRoutes.post("/login", loginLimiter, async (c) => {
  const parsed = await parseJsonBody(c, loginSchema);
  if (!parsed.ok) return parsed.response;

  const { email, password } = parsed.data;

  // Find user
  const user = await findUserByEmail(email);

  if (!user) {
    // Still run a bcrypt comparison so the response takes roughly the same
    // time as a real login attempt — otherwise an attacker could tell
    // "no such account" apart from "wrong password" just by timing.
    await burnTimeForUnknownAccount(password);
    return c.json({ error: "Invalid email or password" }, 401);
  }

  // Verify password
  const valid = await verifyPassword(password, user.passwordHash);

  if (!valid) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  if (!user.emailVerified) {
    return c.json({ error: "Please verify your email before logging in. Check your inbox for the verification link." }, 403);
  }

  // Only after the right password, so suspension isn't revealed to someone
  // guessing at an email address.
  if (user.suspendedAt) {
    return c.json({ error: SUSPENDED_MESSAGE }, 403);
  }

  // A hash from before the cost went up is redone now, while the password
  // is at hand, so older accounts catch up one login at a time.
  if (needsRehash(user.passwordHash)) {
    await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, user.id));
  }

  await startSession(c, user);

  return c.json({
    message: "Logged in successfully",
    user: { id: user.id, name: user.name, email: user.email, isDemo: user.isDemo },
  });
});

// --- Sign in with Google ---
// The browser sends the ID token Google issued (lib/googleToken.ts verifies
// it); everything after that is Jyo's own session, like a password login.
//   - Known Google id, or a verified account with the same email: signed in
//     (the second case is linked to that Google id, safe because Google has
//     confirmed the person owns the address).
//   - Otherwise a new account. Google doesn't know the phone number or that
//     the person agreed to the Terms, so the first call answers
//     "signup_required" and the form sends the token again with both.
// An account nobody verified (someone signed up with this email and never
// clicked the link) is taken over the same way, with its password replaced:
// otherwise whoever typed the address in first would keep a working password.
authRoutes.post("/google", googleLoginLimiter, async (c) => {
  if (!env.GOOGLE_CLIENT_ID) return c.json({ error: "Sign in with Google isn't available." }, 404);

  const parsed = await parseJsonBody(c, googleSignInSchema);
  if (!parsed.ok) return parsed.response;
  const { credential, phone, acceptTerms } = parsed.data;

  const identity = await verifyGoogleCredential(credential);
  if (!identity) return c.json({ error: "Google sign-in didn't work. Please try again." }, 401);
  if (!identity.emailVerified) {
    return c.json({ error: "Your Google email address isn't verified, so we can't use it to sign you in." }, 403);
  }

  const [bySub] = await db
    .select()
    .from(users)
    .where(and(eq(users.googleSub, identity.sub), eq(users.isDeleted, false)))
    .limit(1);
  const user = bySub ?? (await findUserByEmail(identity.email));

  if (user?.googleSub && user.googleSub !== identity.sub) {
    return c.json({ error: "That email is already linked to a different Google account." }, 409);
  }
  if (user?.suspendedAt) return c.json({ error: SUSPENDED_MESSAGE }, 403);

  const takeover = !!user && !user.googleSub && !user.emailVerified;

  if (user && !takeover) {
    if (!user.googleSub) {
      await db
        .update(users)
        .set({ googleSub: identity.sub })
        .where(and(eq(users.id, user.id), sql`${users.googleSub} is null`));
    }
    await startSession(c, user);
    return c.json({
      message: "Logged in successfully",
      user: { id: user.id, name: user.name, email: user.email, isDemo: user.isDemo },
    });
  }

  const name = googleDisplayName(identity.name, identity.email);

  if (!phone || !acceptTerms) {
    return c.json({ status: "signup_required", name, email: identity.email });
  }

  // Nobody knows this password: signing in with a password is not possible
  // until the person sets one through "Forgot password".
  const passwordHash = await hashPassword(crypto.randomBytes(32).toString("hex"));
  const account = {
    name,
    phone,
    passwordHash,
    emailVerified: true,
    googleSub: identity.sub,
    termsAcceptedAt: new Date(),
    termsVersion: TERMS_VERSION,
  };
  const returning = { id: users.id, name: users.name, email: users.email, isDemo: users.isDemo, tokenVersion: users.tokenVersion };

  let created;
  if (takeover) {
    [created] = await db
      .update(users)
      .set({
        ...account,
        verificationToken: null,
        verificationTokenExpiry: null,
        resetToken: null,
        resetTokenExpiry: null,
      })
      .where(and(eq(users.id, user.id), eq(users.emailVerified, false), sql`${users.googleSub} is null`))
      .returning(returning);
  } else {
    try {
      [created] = await db.insert(users).values({ ...account, email: identity.email }).returning(returning);
    } catch (err: any) {
      // Two sign-ins raced past the lookups above (see /register).
      if (err?.code === "23505" || err?.cause?.code === "23505") created = undefined;
      else throw err;
    }
  }

  if (!created) {
    return c.json({ error: "Something changed while signing you in. Please try again." }, 409);
  }

  await startSession(c, created);
  return c.json(
    { message: "Account created", user: { id: created.id, name: created.name, email: created.email, isDemo: created.isDemo } },
    201
  );
});

// Google's display name can be empty or one character; names here are 2 to
// 100, so fall back to the part of the email before the @.
function googleDisplayName(name: string, email: string) {
  const clean = (value: string) => value.trim().slice(0, 100);
  for (const candidate of [clean(name), clean(email.split("@")[0])]) {
    if (candidate.length >= 2) return candidate;
  }
  return "Jyo member";
}

// --- Logout ---
authRoutes.post("/logout", async (c) => {
  await revokeSession(c);
  return c.json({ message: "Logged out successfully" });
});

// Demo mode lives on the account row, which authMiddleware reads on every
// request, so starting or ending it takes effect at once on every device,
// with no new cookie. The account can't vanish between authMiddleware's
// check and these updates in practice, but if it does, that's a 401.
const accountGone = (c: Context) => {
  endSession(c);
  return c.json({ error: "Your session has ended. Please log in again." }, 401);
};

// --- Start demo mode ---
// Anyone can opt in — visitors outside Tirupati who hit a dead end at the
// feed, and Tirupati locals exploring the app while there are few real
// posts to see (see docs/demo-mode-plan.md).
authRoutes.post("/demo/start", authMiddleware, userLimiter, async (c) => {
  const { userId } = c.get("user");
  const demoExpiresAt = new Date(Date.now() + DEMO_SESSION_MS);

  const [updated] = await db
    .update(users)
    .set({ isDemo: true, demoExpiresAt })
    .where(eq(users.id, userId))
    .returning({ id: users.id, name: users.name, email: users.email, isDemo: users.isDemo });

  if (!updated) return accountGone(c);

  return c.json({ message: "Demo mode started", demoExpiresAt, user: updated });
});

// --- Stop demo mode ---
// Lets a user leave early instead of waiting out the full session — demo
// content they created keeps its own expiry and is swept up by the usual
// cleanup cron regardless of when they exit.
authRoutes.post("/demo/stop", authMiddleware, userLimiter, async (c) => {
  const { userId } = c.get("user");

  const [updated] = await db
    .update(users)
    .set({ isDemo: false, demoExpiresAt: null })
    .where(eq(users.id, userId))
    .returning({ id: users.id, name: users.name, email: users.email, isDemo: users.isDemo });

  if (!updated) return accountGone(c);

  return c.json({ message: "Demo mode ended", user: updated });
});

// --- Verify email ---
// A POST, since it changes the account. The email's link opens the app's
// /verify-email page, which sends the token here.
authRoutes.post("/verify-email", async (c) => {
  const parsed = await parseJsonBody(c, verifyEmailSchema);
  if (!parsed.ok) return parsed.response;

  const { token } = parsed.data;

  // Only the token's hash is stored (lib/linkTokens.ts).
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.verificationToken, hashLinkToken(token)), eq(users.isDeleted, false)))
    .limit(1);

  if (!user) {
    return c.json({ error: "Invalid or expired verification link" }, 400);
  }

  // The link opened again (a second click, another tab): still a success.
  // That's why the token is kept after use: only its hash is stored, and all
  // it can do now is confirm an email that is already confirmed.
  if (user.emailVerified) {
    return c.json({ message: "Your email is already verified. You can log in." });
  }

  if (!user.verificationTokenExpiry || user.verificationTokenExpiry < new Date()) {
    return c.json({ error: "Verification link has expired. Please request a new one." }, 400);
  }

  await db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id));

  return c.json({ message: "Email verified successfully. You can now log in." });
});

// --- Forgot password ---
authRoutes.post("/forgot-password", forgotPasswordLimiter, async (c) => {
  const parsed = await parseJsonBody(c, forgotPasswordSchema);
  if (!parsed.ok) return parsed.response;

  const { email } = parsed.data;

  const user = await findUserByEmail(email);

  // Always return success even if email not found — prevents email enumeration
  if (!user) {
    return c.json({ message: "If that email is registered you will receive a reset link." });
  }

  // The email gets the token; the database keeps only its hash.
  const { token: resetLinkToken, hash: resetToken } = newLinkToken();
  const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db
    .update(users)
    .set({ resetToken, resetTokenExpiry })
    .where(eq(users.id, user.id));

  sendPasswordResetEmail(email, resetLinkToken)
    .catch((err) => logger.error({ err, userId: user.id }, "Reset email failed"));

  return c.json({ message: "If that email is registered you will receive a reset link." });
});

// --- Reset password ---
authRoutes.post("/reset-password", resetPasswordLimiter, async (c) => {
  const parsed = await parseJsonBody(c, resetPasswordSchema);
  if (!parsed.ok) return parsed.response;

  const { token, password } = parsed.data;

  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.resetToken, hashLinkToken(token)), eq(users.isDeleted, false)))
    .limit(1);

  if (!user) {
    return c.json({ error: "Invalid or expired reset link" }, 400);
  }

  // Check expiry
  if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
    return c.json({ error: "Reset link has expired. Please request a new one." }, 400);
  }

  const passwordHash = await hashPassword(password);

  // Bumping tokenVersion ends every session signed before, on every device:
  // if the password was reset because someone else had the account, their
  // login stops working too, not just in 7 days when the cookie expires.
  // Only while the token is still on the row: of two submits at once, one
  // sets the password and the other finds the link used.
  const [reset] = await db
    .update(users)
    .set({ passwordHash, resetToken: null, resetTokenExpiry: null, tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(and(eq(users.id, user.id), eq(users.resetToken, user.resetToken!)))
    .returning({ id: users.id });

  if (!reset) {
    return c.json({ error: "Invalid or expired reset link" }, 400);
  }

  // Devices signed out by the reset stop getting this account's notifications
  // too; each turns them back on when it signs in again.
  await removeAllSubscriptions(user.id);

  return c.json({ message: "Password reset successfully. You can now log in." });
});

// The same answer whether the email has no account, a verified one, or one
// waiting to be verified, so this can't be used to find out which emails
// have accounts (as with forgot-password). Only the last gets an email.
const RESEND_MESSAGE = "If that email has an account waiting to be verified, a new link is on its way. Please check your inbox.";

authRoutes.post("/resend-verification", resendVerificationLimiter, async (c) => {
  const parsed = await parseJsonBody(c, resendVerificationSchema);
  if (!parsed.ok) return parsed.response;

  const { email } = parsed.data;

  const user = await findUserByEmail(email);

  if (!user || user.emailVerified) {
    return c.json({ message: RESEND_MESSAGE });
  }

  // A new token; the email gets it, the database keeps only its hash.
  const { token: verificationLinkToken, hash: verificationToken } = newLinkToken();
  const verificationTokenExpiry = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

  await db
    .update(users)
    .set({ verificationToken, verificationTokenExpiry })
    .where(eq(users.id, user.id));

  sendVerificationEmail(email, verificationLinkToken)
    .catch((err) => logger.error({ err, userId: user.id }, "Resend verification failed"));

  return c.json({ message: RESEND_MESSAGE });
});