import { cn } from "@/lib/utils";

// A solid green disc that pops in, then a tick that draws itself inside it
// (`success-disc` and `draw-tick` in index.css). Shown once, when something
// the person asked for has gone through; with reduced motion the finished
// tick is simply there. The tick is the page colour, the pairing the leaf
// accent is checked against (9.2:1 in the dark theme, 5.0:1 in the light).
//
// The disc fills the whole 52-unit box and swells to 106% for a moment as it
// pops in. An <svg> clips whatever leaves its box, so that swell used to cut
// flat edges into the disc, which read as a square flashing before the circle
// settled. `overflow-visible` lets it swell past the box.
export function SuccessTick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 52 52" fill="none" aria-hidden="true" className={cn("size-24 overflow-visible text-leaf", className)}>
      <circle cx="26" cy="26" r="26" fill="currentColor" className="success-disc" />
      <path
        d="M15 27.5l8 8L37.5 19"
        stroke="var(--color-canvas)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
        className="draw-tick"
      />
    </svg>
  );
}
