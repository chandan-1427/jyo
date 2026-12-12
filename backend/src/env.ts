// Centralized, fail-fast environment loading. Importing this module
// validates all required variables are present — a missing/misspelled
// var throws at boot instead of letting the app run with an empty or
// undefined secret (e.g. an empty JWT signing key).

const REQUIRED_ENV_VARS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "RESEND_API_KEY",
] as const;

for (const key of REQUIRED_ENV_VARS) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

// Sessions are HMAC-signed with JWT_SECRET; a short one could be guessed
// offline from any one token, letting anyone sign in as anyone. 32
// characters is the floor for HS256 (generate one with
// `openssl rand -base64 48`).
if (process.env.JWT_SECRET!.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters");
}

export const env = {
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_SECRET: process.env.JWT_SECRET!,
  SUPABASE_URL: process.env.SUPABASE_URL!,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY!,
  RESEND_API_KEY: process.env.RESEND_API_KEY!,
  APP_URL: process.env.APP_URL ?? "http://localhost:5173",
  PORT: process.env.PORT && !Number.isNaN(Number(process.env.PORT)) ? Number(process.env.PORT) : 3000,
  APP_ENV: process.env.APP_ENV ?? "development",
  LOG_LEVEL:
    process.env.LOG_LEVEL ??
    (process.env.APP_ENV === "production" ? "info" : "debug"),
  // Optional — Sentry is a no-op when unset, so local dev and the test
  // suite don't need it configured at all.
  SENTRY_DSN: process.env.SENTRY_DSN,
  // Optional, as a set: push notifications are off unless all three are set.
  // The key pair must never change once in use: every subscription is tied
  // to the public key, so a new pair silently stops all of them.
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  // Optional: where reports of posts and people are emailed. Reports are
  // stored either way.
  REPORTS_EMAIL: process.env.REPORTS_EMAIL,
  // Optional: Sign in with Google is off (the endpoint answers 404) unless this
  // is set. It is public, the same value the frontend is built with; there is
  // no client secret, since only the token Google issues is verified.
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || undefined,
  // Who can open the admin portal: comma-separated emails. An account is an
  // admin only while its verified email is listed here, checked on every
  // request, so removing an address takes effect at once.
  ADMIN_EMAILS: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};
