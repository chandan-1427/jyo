import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { resolvePreset } from "@/lib/avatarPresets";
import { GRID, pixelAvatar } from "@/lib/pixelAvatar";

interface AvatarProps {
  // The account id: picks a default picture when there's no photo and no
  // choice. It never changes, so neither does the picture.
  seed?: string | null;
  // The default picture they chose, if any.
  preset?: string | null;
  src?: string | null;
  // Size, e.g. "size-8".
  className?: string;
}

// A person's photo, or a default pixel picture until they add one.
export function Avatar({ seed, preset, src, className }: AvatarProps) {
  const chosen = useMemo(() => (src ? null : resolvePreset(preset, seed ?? "")), [src, preset, seed]);
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-lifted", className)}>
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        chosen && <PresetArt preset={chosen} />
      )}
    </span>
  );
}

export function PresetArt({ preset }: { preset: ReturnType<typeof resolvePreset> }) {
  const art = useMemo(() => pixelAvatar(preset), [preset]);
  return (
    <svg viewBox={`0 0 ${GRID} ${GRID}`} shapeRendering="crispEdges" aria-hidden="true" className="size-full">
      <rect width={GRID} height={GRID} fill={preset.light} />
      <path d={art.path} fill={preset.dark} />
    </svg>
  );
}
