import { describe, expect, it } from "vitest";
import { AVATAR_PRESETS, AVATAR_PRESET_IDS, resolvePreset } from "./avatarPresets";
import { GRID, pixelAvatar } from "./pixelAvatar";

describe("pixelAvatar", () => {
  it("draws the same picture for the same preset", () => {
    expect(pixelAvatar(AVATAR_PRESETS[0])).toEqual(pixelAvatar(AVATAR_PRESETS[0]));
  });

  it("keeps every square on the grid and never overlaps two", () => {
    for (const preset of AVATAR_PRESETS) {
      const covered = new Set<string>();
      for (const c of pixelAvatar(preset).dark) {
        expect(c.x + c.size).toBeLessThanOrEqual(GRID);
        expect(c.y + c.size).toBeLessThanOrEqual(GRID);
        for (let j = 0; j < c.size; j++) {
          for (let i = 0; i < c.size; i++) {
            const key = `${c.x + i},${c.y + j}`;
            expect(covered.has(key)).toBe(false);
            covered.add(key);
          }
        }
      }
    }
  });

  it("fades from pale to deep: more deep squares at the deep end than the pale end", () => {
    const { dark } = pixelAvatar({ ...AVATAR_PRESETS[0], angle: 0 });
    const area = (from: number, to: number) =>
      dark.filter((c) => c.x >= from && c.x < to).reduce((sum, c) => sum + c.size * c.size, 0);
    expect(area(GRID * 0.75, GRID)).toBeGreaterThan(area(0, GRID * 0.25));
  });
});

describe("resolvePreset", () => {
  it("uses the chosen one when it exists", () => {
    expect(resolvePreset("gold", "any").id).toBe("gold");
  });

  it("picks one from the seed otherwise, the same one each time", () => {
    const a = resolvePreset(null, "user-1");
    expect(AVATAR_PRESET_IDS).toContain(a.id);
    expect(resolvePreset(undefined, "user-1")).toBe(a);
    expect(resolvePreset("not-a-preset", "user-1")).toBe(a);
  });

  it("has unique ids", () => {
    expect(new Set(AVATAR_PRESET_IDS).size).toBe(AVATAR_PRESET_IDS.length);
  });
});
