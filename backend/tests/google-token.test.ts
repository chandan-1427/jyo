import { describe, it, expect, vi } from "vitest";

// Google's real signing keys are replaced by a pair made here, so tokens can
// be signed with the same checks (signature, issuer, audience, expiry) that
// verifyGoogleCredential applies to Google's.
const keys = vi.hoisted(() => ({ good: null as CryptoKey | null, publicKey: null as CryptoKey | null }));

vi.mock("jose", async (importOriginal) => {
  const actual = await importOriginal<typeof import("jose")>();
  const pair = await actual.generateKeyPair("RS256");
  keys.good = pair.privateKey;
  keys.publicKey = pair.publicKey;
  return { ...actual, createRemoteJWKSet: () => async () => pair.publicKey };
});

import { SignJWT, generateKeyPair } from "jose";
import { verifyGoogleCredential } from "../src/lib/googleToken.js";

const AUDIENCE = "test-google-client-id.apps.googleusercontent.com";

type Claims = Record<string, unknown>;
async function token(
  claims: Claims = {},
  options: { key?: CryptoKey; alg?: string; issuer?: string; audience?: string; expires?: string | number } = {}
) {
  return new SignJWT({ sub: "google-sub-1", email: "Ravi@Example.com", email_verified: true, name: "Ravi Kumar", ...claims })
    .setProtectedHeader({ alg: options.alg ?? "RS256" })
    .setIssuer(options.issuer ?? "https://accounts.google.com")
    .setAudience(options.audience ?? AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(options.expires ?? "1h")
    .sign(options.key ?? keys.good!);
}

describe("verifyGoogleCredential", () => {
  it("accepts a token Google signed for this app and reads who it's about", async () => {
    expect(await verifyGoogleCredential(await token())).toEqual({
      sub: "google-sub-1",
      email: "ravi@example.com",
      emailVerified: true,
      name: "Ravi Kumar",
    });
  });

  it("accepts the issuer written without https://, which Google also uses", async () => {
    expect(await verifyGoogleCredential(await token({}, { issuer: "accounts.google.com" }))).not.toBeNull();
  });

  it("rejects a token made for another app (wrong audience)", async () => {
    expect(await verifyGoogleCredential(await token({}, { audience: "someone-elses-app.apps.googleusercontent.com" }))).toBeNull();
  });

  it("rejects a token from another issuer", async () => {
    expect(await verifyGoogleCredential(await token({}, { issuer: "https://evil.example.com" }))).toBeNull();
  });

  it("rejects an expired token", async () => {
    const expired = Math.floor(Date.now() / 1000) - 3600;
    expect(await verifyGoogleCredential(await token({}, { expires: expired }))).toBeNull();
  });

  it("rejects a token signed with a key that isn't Google's", async () => {
    const { privateKey } = await generateKeyPair("RS256");
    expect(await verifyGoogleCredential(await token({}, { key: privateKey }))).toBeNull();
  });

  it("rejects a token signed with a different algorithm", async () => {
    const secret = new TextEncoder().encode("x".repeat(64));
    const hs = await new SignJWT({ sub: "google-sub-1", email: "ravi@example.com", email_verified: true })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://accounts.google.com")
      .setAudience(AUDIENCE)
      .setExpirationTime("1h")
      .sign(secret);
    expect(await verifyGoogleCredential(hs)).toBeNull();
  });

  it("rejects an unsigned token", async () => {
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const unsigned = `${part({ alg: "none", typ: "JWT" })}.${part({
      sub: "google-sub-1",
      email: "ravi@example.com",
      email_verified: true,
      iss: "https://accounts.google.com",
      aud: AUDIENCE,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })}.`;
    expect(await verifyGoogleCredential(unsigned)).toBeNull();
  });

  it("rejects text that isn't a token at all", async () => {
    expect(await verifyGoogleCredential("")).toBeNull();
    expect(await verifyGoogleCredential("not-a-jwt")).toBeNull();
    expect(await verifyGoogleCredential("a.b.c")).toBeNull();
  });

  it("rejects a token without a subject or an email", async () => {
    expect(await verifyGoogleCredential(await token({ sub: undefined }))).toBeNull();
    expect(await verifyGoogleCredential(await token({ email: undefined }))).toBeNull();
  });

  it("treats anything other than a real true as an unverified email", async () => {
    for (const value of ["true", 1, undefined, false]) {
      const result = await verifyGoogleCredential(await token({ email_verified: value }));
      expect(result?.emailVerified).toBe(false);
    }
  });

  it("copes with a token that has no name", async () => {
    expect((await verifyGoogleCredential(await token({ name: undefined })))?.name).toBe("");
  });
});
