import { cn } from "@/lib/utils";

const HEART = "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

// Where each small heart drifts to, in px, and when it sets off (ms).
const FLOATERS = [
  { x: -46, y: -64, delay: 380, size: 14 },
  { x: 40, y: -72, delay: 460, size: 12 },
  { x: -18, y: -88, delay: 540, size: 10 },
  { x: 58, y: -44, delay: 620, size: 10 },
  { x: -60, y: -34, delay: 700, size: 12 },
];

// The success mark for a thank-you note, deliberately unlike the tick: a
// heart that swells in with a double beat, a ring that spreads from it, and
// a few small hearts that drift up and fade (`thanks-*` in index.css). It
// plays once; with reduced motion only the finished heart is shown.
export function ThanksBurst({ className }: { className?: string }) {
  return (
    <div className={cn("relative grid size-24 place-items-center text-leaf", className)} aria-hidden="true">
      <span className="thanks-ring absolute inset-2 rounded-full border-2 border-current" />
      <svg viewBox="0 0 24 24" className="thanks-heart size-16 overflow-visible" fill="currentColor">
        <path d={HEART} />
      </svg>
      {FLOATERS.map((f, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          fill="currentColor"
          className="thanks-floater pointer-events-none absolute"
          style={{
            width: f.size,
            height: f.size,
            ["--x" as string]: `${f.x}px`,
            ["--y" as string]: `${f.y}px`,
            animationDelay: `${f.delay}ms`,
          }}
        >
          <path d={HEART} />
        </svg>
      ))}
    </div>
  );
}
