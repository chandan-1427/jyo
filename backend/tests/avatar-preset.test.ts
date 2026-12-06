import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../src/lib/mailer.js", () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
  notifyPoster: vi.fn(),
  notifyPicker: vi.fn(),
}));

import { createApp } from "../src/app.js";
import { resetDb } from "./helpers/db.js";
import { createVerifiedUser, authedRequest } from "./helpers/auth.js";

const app = createApp();

beforeEach(async () => {
  await resetDb();
});

const choose = (cookie: string, preset: unknown) =>
  authedRequest(app, "/users/me/avatar", cookie, { method: "PATCH", body: JSON.stringify({ preset }) });
const me = async (cookie: string) => (await (await authedRequest(app, "/users/me", cookie)).json()).user;

describe("default avatars", () => {
  it("starts with none chosen", async () => {
    const user = await createVerifiedUser(app);
    expect((await me(user.cookie)).avatarPreset).toBeNull();
  });

  it("saves the one chosen and returns it with the profile", async () => {
    const user = await createVerifiedUser(app);
    const res = await choose(user.cookie, "gold");
    expect(res.status).toBe(200);
    expect((await res.json()).user).toMatchObject({ avatarPreset: "gold", avatarUrl: null });
    expect(await me(user.cookie)).toMatchObject({ avatarPreset: "gold" });
  });

  it("can be changed, and removing the avatar goes back to none", async () => {
    const user = await createVerifiedUser(app);
    await choose(user.cookie, "gold");
    await choose(user.cookie, "teal");
    expect((await me(user.cookie)).avatarPreset).toBe("teal");

    const removed = await authedRequest(app, "/users/me/avatar", user.cookie, { method: "DELETE" });
    expect(removed.status).toBe(200);
    expect((await me(user.cookie)).avatarPreset).toBeNull();
  });

  it("refuses an id that isn't one of ours", async () => {
    const user = await createVerifiedUser(app);
    for (const bad of ["magenta", "", null, 5, "https://example.com/x.png"]) {
      const res = await choose(user.cookie, bad);
      expect(res.status).toBe(400);
    }
    expect((await me(user.cookie)).avatarPreset).toBeNull();
  });

  it("needs a login", async () => {
    const res = await app.request("/users/me/avatar", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ preset: "blue" }),
    });
    expect(res.status).toBe(401);
  });
});
