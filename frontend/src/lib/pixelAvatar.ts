import type { AvatarPreset } from "./avatarPresets";

// The picture for a preset: a grid of squares, each the pale or the deep
// colour, where the share of deep ones grows across the circle in the
// preset's direction. Ordered (Bayer) dithering decides which squares, which
// is what makes the chequered band in the middle and the thinning scatter
// towards either end. Near the deep end the squares double in size.

export const GRID = 24;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function pixelAvatar(preset: AvatarPreset) {
  const rad = (preset.angle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const reach = Math.abs(dx) + Math.abs(dy);

  // How far along the fade a point is: 0 at the pale end, 1 at the deep end,
  // with the very ends flattened so each has a solid area.
  const at = (x: number, y: number) => {
    const t = ((x / GRID - 0.5) * dx + (y / GRID - 0.5) * dy) / reach + 0.5;
    return clamp01((t - 0.1) / 0.8);
  };

  const dark: { x: number; y: number; size: number }[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      // Decided per aligned 2 by 2 block, so big squares never overlap small ones.
      const big = at(x - (x % 2) + 1, y - (y % 2) + 1) > 0.66;
      if (big && (x % 2 || y % 2)) continue;
      const size = big ? 2 : 1;
      const level = at(x + size / 2, y + size / 2);
      const threshold = (BAYER[(y / size) % 4 | 0][(x / size) % 4 | 0] + 0.5) / 16;
      if (level > threshold) dark.push({ x, y, size });
    }
  }
  return { dark, path: dark.map((c) => `M${c.x} ${c.y}h${c.size}v${c.size}h-${c.size}z`).join("") };
}
