import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../src/lib/mailer.js", () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
  notifyPoster: vi.fn(),
  notifyPicker: vi.fn(),
}));

// Google's signature check is faked: a credential is a key into this table
// of what Google "says" about each token. verifyGoogleCredential itself only
// adds the JWT checks, which need Google's real keys.
const identities = new Map<string, { sub: string; email: string; emailVerified: boolean; name: string }>();
vi.mock("../src/lib/googleToken.js", () => ({
  verifyGoogleCredential: async (credential: string) => identities.get(credential) ?? null,
}));

import { eq } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { db } from "../src/db/index.js";
import { users } from "../src/db/schema.js";
import { resetDb } from "./helpers/db.js";
import { createVerifiedUser, authedRequest, verifyEmail } from "./helpers/auth.js";
import { sendVerificationEmail } from "../src/lib/mailer.js";

const app = createApp();

beforeEach(async () => {
  await resetDb();
  identities.clear();
  vi.clearAllMocks();
});

function google(credential: string, who: { sub?: string; email?: string; emailVerified?: boolean; name?: string } = {}) {
  identities.set(credential, {
    sub: who.sub ?? "google-sub-1",
    email: who.email ?? "ravi@example.com",
    emailVerified: who.emailVerified ?? true,
    name: who.name ?? "Ravi Kumar",
  });
  return credential;
}

const signIn = (body: Record<string, unknown>) =>
  app.request("/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const cookieOf = (res: Response) => res.headers.get("set-cookie")!.split(";")[0];
const DETAILS = { phone: "9876543210", acceptTerms: true };
const rows = (email: string) => db.select().from(users).where(eq(users.email, email));

describe("a new person signing in with Google", () => {
  it("is asked for a phone number and the Terms first, and nothing is created yet", async () => {
    const res = await signIn({ credential: google("t1") });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "signup_required", name: "Ravi Kumar", email: "ravi@example.com" });
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(await rows("ravi@example.com")).toHaveLength(0);
  });

  it("still asks when only one of the two is sent", async () => {
    google("t1");
    expect((await (await signIn({ credential: "t1", phone: "9876543210" })).json()).status).toBe("signup_required");
    expect((await (await signIn({ credential: "t1", acceptTerms: true })).json()).status).toBe("signup_required");
    expect(await rows("ravi@example.com")).toHaveLength(0);
  });

  it("rejects a malformed phone number with the field's message", async () => {
    const res = await signIn({ credential: google("t1"), phone: "12345", acceptTerms: true });
    expect(res.status).toBe(400);
    expect((await res.json()).details.phone).toBeDefined();
  });

  it("gets a verified account and a session once both are given", async () => {
    const res = await signIn({ credential: google("t1"), ...DETAILS });
    expect(res.status).toBe(201);
    const cookie = cookieOf(res);

    const [row] = await rows("ravi@example.com");
    expect(row.emailVerified).toBe(true);
    expect(row.googleSub).toBe("google-sub-1");
    expect(row.phone).toBe("9876543210");
    expect(row.termsAcceptedAt).toBeInstanceOf(Date);
    expect(sendVerificationEmail).not.toHaveBeenCalled();

    const me = await (await authedRequest(app, "/users/me", cookie)).json();
    expect(me.user.googleLinked).toBe(true);
    expect(me.user.email).toBe("ravi@example.com");
  });

  it("can't log in with a password nobody set, but can ask for a reset", async () => {
    await signIn({ credential: google("t1"), ...DETAILS });
    const login = await app.request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ravi@example.com", password: "password123" }),
    });
    expect(login.status).toBe(401);
  });

  it("falls back to the email's name when Google gives none", async () => {
    await signIn({ credential: google("t1", { name: "" }), ...DETAILS });
    expect((await rows("ravi@example.com"))[0].name).toBe("ravi");
  });

  it("signs in again as the same account on the next visit", async () => {
    const first = await signIn({ credential: google("t1"), ...DETAILS });
    const second = await signIn({ credential: "t1" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(await rows("ravi@example.com")).toHaveLength(1);
  });

  it("is matched by Google's id, so changing the Google address doesn't make a second account", async () => {
    await signIn({ credential: google("t1"), ...DETAILS });
    const res = await signIn({ credential: google("t2", { email: "new-address@example.com" }) });
    expect(res.status).toBe(200);
    expect((await res.json()).user.email).toBe("ravi@example.com");
  });
});

describe("refusals", () => {
  it("rejects a token Google didn't issue for this app", async () => {
    const res = await signIn({ credential: "forged" });
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("rejects a Google address Google hasn't verified", async () => {
    const res = await signIn({ credential: google("t1", { emailVerified: false }), ...DETAILS });
    expect(res.status).toBe(403);
    expect(await rows("ravi@example.com")).toHaveLength(0);
  });

  it("rejects a request without a credential", async () => {
    expect((await signIn({})).status).toBe(400);
  });

  it("won't sign a different Google account into an account already linked to one", async () => {
    await signIn({ credential: google("t1"), ...DETAILS });
    const res = await signIn({ credential: google("t2", { sub: "someone-else" }) });
    expect(res.status).toBe(409);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("refuses a suspended account", async () => {
    await signIn({ credential: google("t1"), ...DETAILS });
    await db.update(users).set({ suspendedAt: new Date() }).where(eq(users.email, "ravi@example.com"));
    const res = await signIn({ credential: "t1" });
    expect(res.status).toBe(403);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("someone who already has an account with that email", () => {
  it("is signed into it and the Google id is linked, with no new details asked", async () => {
    const existing = await createVerifiedUser(app, { email: "ravi@example.com", phone: "9123456780", name: "Ravi Old" });
    const res = await signIn({ credential: google("t1") });
    expect(res.status).toBe(200);

    const all = await rows("ravi@example.com");
    expect(all).toHaveLength(1);
    expect(all[0].googleSub).toBe("google-sub-1");
    expect(all[0].phone).toBe("9123456780");
    expect(all[0].name).toBe("Ravi Old");

    // The password still works as well.
    const login = await app.request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: existing.email, password: "password123" }),
    });
    expect(login.status).toBe(200);
  });

  it("matches the email whatever its capitalisation", async () => {
    await createVerifiedUser(app, { email: "ravi@example.com" });
    const res = await signIn({ credential: google("t1", { email: "Ravi@Example.com" }) });
    expect(res.status).toBe(200);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("takes over an account nobody verified, replacing the password it was made with", async () => {
    // Someone typed this address in first and never clicked the link.
    await app.request("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Squatter", email: "ravi@example.com", password: "squatter-pass", phone: "9000000000", acceptTerms: true }),
    });

    const ask = await signIn({ credential: google("t1") });
    expect((await ask.json()).status).toBe("signup_required");

    const res = await signIn({ credential: "t1", ...DETAILS });
    expect(res.status).toBe(201);

    const all = await rows("ravi@example.com");
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe("Ravi Kumar");
    expect(all[0].phone).toBe("9876543210");
    expect(all[0].emailVerified).toBe(true);
    expect(all[0].verificationToken).toBeNull();

    const squatterLogin = await app.request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ravi@example.com", password: "squatter-pass" }),
    });
    expect(squatterLogin.status).toBe(401);
  });

  it("makes a new account when the old one with that email was deleted", async () => {
    const old = await createVerifiedUser(app, { email: "ravi@example.com" });
    await db.update(users).set({ isDeleted: true, deletedAt: new Date() }).where(eq(users.email, old.email));

    const res = await signIn({ credential: google("t1"), ...DETAILS });
    expect(res.status).toBe(201);
    expect((await rows("ravi@example.com")).filter((u) => !u.isDeleted)).toHaveLength(1);
  });
});

describe("deleting an account that signs in with Google", () => {
  const remove = (cookie: string, body: unknown) =>
    authedRequest(app, "/users/me", cookie, { method: "DELETE", body: JSON.stringify(body) });

  it("works with a fresh Google token for the same Google account, no password needed", async () => {
    const cookie = cookieOf(await signIn({ credential: google("t1"), ...DETAILS }));
    const res = await remove(cookie, { credential: google("fresh") });
    expect(res.status).toBe(200);
    expect((await rows("ravi@example.com"))[0].isDeleted).toBe(true);
  });

  it("refuses a token for a different Google account", async () => {
    const cookie = cookieOf(await signIn({ credential: google("t1"), ...DETAILS }));
    const res = await remove(cookie, { credential: google("other", { sub: "someone-else" }) });
    expect(res.status).toBe(403);
    expect((await rows("ravi@example.com"))[0].isDeleted).toBe(false);
  });

  it("refuses a Google token for a password-only account", async () => {
    const user = await createVerifiedUser(app, { email: "plain@example.com" });
    const res = await remove(user.cookie, { credential: google("t1", { email: "plain@example.com" }) });
    expect(res.status).toBe(403);
  });

  it("still asks for one of the two", async () => {
    const user = await createVerifiedUser(app);
    const res = await remove(user.cookie, {});
    expect(res.status).toBe(400);
    expect((await res.json()).details.password).toBeDefined();
  });
});

// Retries, double taps and two tabs: the same sign-in arriving more than once
// at the same moment must end with one account, and never an error page.
describe("at the same moment", () => {
  it("two first sign-ins for one person make one account", async () => {
    google("t1");
    const results = await Promise.all([signIn({ credential: "t1", ...DETAILS }), signIn({ credential: "t1", ...DETAILS })]);
    const statuses = results.map((r) => r.status).sort();

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.every((s) => [200, 201, 409].includes(s))).toBe(true);
    expect(await rows("ravi@example.com")).toHaveLength(1);
  });

  it("a burst of them still makes one account and no server errors", async () => {
    google("t1");
    const results = await Promise.all(Array.from({ length: 6 }, () => signIn({ credential: "t1", ...DETAILS })));

    expect(results.every((r) => r.status < 500)).toBe(true);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await rows("ravi@example.com")).toHaveLength(1);
  });

  it("linking an existing account twice at once leaves it linked once", async () => {
    await createVerifiedUser(app, { email: "ravi@example.com" });
    google("t1");
    const results = await Promise.all([signIn({ credential: "t1" }), signIn({ credential: "t1" })]);

    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const all = await rows("ravi@example.com");
    expect(all).toHaveLength(1);
    expect(all[0].googleSub).toBe("google-sub-1");
  });

  it("an email's owner verifying while Google takes the account over ends consistently", async () => {
    await app.request("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Owner", email: "ravi@example.com", password: "owner-pass1", phone: "9000000000", acceptTerms: true }),
    });
    const [, verifyToken] = vi.mocked(sendVerificationEmail).mock.calls.at(-1)!;

    google("t1");
    const [verify, takeover] = await Promise.all([verifyEmail(app, verifyToken), signIn({ credential: "t1", ...DETAILS })]);

    expect(verify.status).toBeLessThan(500);
    expect(takeover.status).toBeLessThan(500);
    const all = await rows("ravi@example.com");
    expect(all).toHaveLength(1);
    expect(all[0].emailVerified).toBe(true);
    // Google got the account exactly when it was told so.
    expect(all[0].googleSub !== null).toBe([200, 201].includes(takeover.status));
    if (takeover.status === 409) expect(all[0].name).toBe("Owner");
  });
});
