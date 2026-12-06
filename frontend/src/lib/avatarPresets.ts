// Jyo's default avatars, for anyone without a photo. Each is a circle of one
// colour fading into a darker shade across a dithered pixel pattern (see
// pixelAvatar.ts); a preset fixes the two colours and which way it fades.
//
// Someone who hasn't chosen one gets one picked from their account id, so it
// is stable and nothing needs storing. The ids are saved when someone picks
// one, and the API accepts only these (backend/src/lib/avatarPresets.ts keeps
// the same list; a test fails if they differ). Never rename or reuse an id.

export type AvatarPreset = {
  id: string;
  label: string;
  // The pale side and the deep side of the fade.
  light: string;
  dark: string;
  // Direction the fade runs towards the dark side, in degrees; 0 is to the
  // right, 90 is down.
  angle: number;
};

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  { id: "blue", label: "Blue", light: "#7ab8ff", dark: "#1d4fc7", angle: -45 },
  { id: "orange", label: "Orange", light: "#ffb36b", dark: "#e0540b", angle: 135 },
  { id: "gold", label: "Gold", light: "#ffe58f", dark: "#c78a00", angle: -135 },
  { id: "green", label: "Green", light: "#82e6a4", dark: "#13803f", angle: 45 },
  { id: "purple", label: "Purple", light: "#c9adff", dark: "#5a2bd0", angle: -20 },
  { id: "pink", label: "Pink", light: "#ffabd2", dark: "#c4166a", angle: 160 },
  { id: "teal", label: "Teal", light: "#72e8e3", dark: "#0b7a86", angle: 70 },
  { id: "red", label: "Red", light: "#ff9d8c", dark: "#c0281f", angle: -110 },
  { id: "sky", label: "Sky", light: "#a6e0ff", dark: "#1771b8", angle: 20 },
  { id: "amber", label: "Amber", light: "#ffd27a", dark: "#d4560a", angle: -70 },
  { id: "lime", label: "Lime", light: "#d4f27c", dark: "#3d8f12", angle: 110 },
  { id: "violet", label: "Violet", light: "#e0b3ff", dark: "#8a22c9", angle: 200 },
] as const;

export const AVATAR_PRESET_IDS = AVATAR_PRESETS.map((p) => p.id);

function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// The one to show: the one they chose, else one picked from the seed.
export function resolvePreset(chosen: string | null | undefined, seed: string): AvatarPreset {
  return (
    AVATAR_PRESETS.find((p) => p.id === chosen) ?? AVATAR_PRESETS[hash(seed || "?") % AVATAR_PRESETS.length]
  );
}
