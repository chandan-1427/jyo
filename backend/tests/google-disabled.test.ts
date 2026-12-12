import { describe, it, expect, vi } from "vitest";

vi.mock("../src/lib/mailer.js", () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
  notifyPoster: vi.fn(),
  notifyPicker: vi.fn(),
}));

// env.ts reads the environment once when first imported, so the app is loaded
// again here with no GOOGLE_CLIENT_ID set, as on a deployment without it.
describe("without GOOGLE_CLIENT_ID", () => {
  it("answers 404 and never touches a token", async () => {
    vi.resetModules();
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    const { createApp } = await import("../src/app.js");
    const { verifyGoogleCredential } = await import("../src/lib/googleToken.js");

    const res = await createApp().request("/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: "anything" }),
    });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toMatch(/isn't available/);
    expect(res.headers.get("set-cookie")).toBeNull();

    expect(await verifyGoogleCredential("anything")).toBeNull();
    vi.unstubAllEnvs();
  });
});
