// The ids of the default avatars someone can choose instead of a photo. The
// pictures themselves are drawn by the frontend (frontend/src/lib/
// avatarPresets.ts); a test fails if the two lists differ. Never rename or
// reuse an id: accounts store it.
export const AVATAR_PRESET_IDS = [
  "blue",
  "orange",
  "gold",
  "green",
  "purple",
  "pink",
  "teal",
  "red",
  "sky",
  "amber",
  "lime",
  "violet",
] as const;
