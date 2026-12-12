import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../env.js";

// Sign-in with Google hands the browser an ID token: a JWT Google signed for
// our client ID. Checking its signature against Google's published keys
// (cached, and refreshed when Google rotates them), its audience, issuer and
// expiry is all it takes to know who the person is; no client secret or
// redirect is involved.
const GOOGLE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
};

// null for anything that isn't a valid, unexpired token made for this app.
export async function verifyGoogleCredential(credential: string): Promise<GoogleIdentity | null> {
  if (!env.GOOGLE_CLIENT_ID) return null;
  try {
    const { payload } = await jwtVerify(credential, GOOGLE_KEYS, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: env.GOOGLE_CLIENT_ID,
    });
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
    return {
      sub: payload.sub,
      email: payload.email.trim().toLowerCase(),
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === "string" ? payload.name : "",
    };
  } catch {
    return null;
  }
}
