import { describe, expect, it } from "vitest";
import { AVATAR_PRESET_IDS as backend } from "./avatarPresets.js";
import { AVATAR_PRESET_IDS as frontend } from "../../../frontend/src/lib/avatarPresets.ts";

// The API accepts only ids the frontend can draw, so the lists must match.
describe("default avatar ids", () => {
  it("are the same in the frontend and the API, in the same order", () => {
    expect([...backend]).toEqual(frontend);
  });
});
