import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// How long the wordmark is on its own before the cover starts to lift, and
// how long the lift takes. Home starts its entrance animations at HOLD_MS, so
// the page is arriving while the cover dissolves, not after it.
export const INTRO_HOLD_MS = 1100;
const FADE_MS = 450;
const LETTER_STEP_MS = 90;

// The first thing someone sees on their first visit of a session: the
// wordmark alone in the middle of the screen, letters rising in turn and the
// dot landing last, then the cover lifts onto the home page. It is a first
// impression people see once, which is what earns it a flourish [01 §7, 07];
// it is not shown again in the session, and not at all with reduced motion
// (Home decides that). The cover is decorative, so it is hidden from screen
// readers and the page underneath is already in the document.
export function LogoIntro({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // The page can't scroll under a cover nobody can see through.
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const lift = window.setTimeout(() => setLeaving(true), INTRO_HOLD_MS);
    const done = window.setTimeout(onDone, INTRO_HOLD_MS + FADE_MS);
    return () => {
      document.documentElement.style.overflow = previous;
      window.clearTimeout(lift);
      window.clearTimeout(done);
    };
  }, [onDone]);

  return (
    <div
      aria-hidden="true"
      style={{ transitionDuration: `${FADE_MS}ms` }}
      className={cn(
        "fixed inset-0 z-[100] grid place-items-center bg-canvas transition-opacity ease-out",
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      )}
    >
      <p
        style={{ transitionDuration: `${FADE_MS}ms` }}
        className={cn(
          "font-display text-7xl font-semibold tracking-tight text-fg transition-[scale] ease-out sm:text-8xl",
          leaving ? "scale-105" : "scale-100"
        )}
      >
        {["J", "y", "o"].map((letter, i) => (
          <span
            key={letter}
            className="inline-block animate-logo-in"
            style={{ animationDelay: `${i * LETTER_STEP_MS}ms` }}
          >
            {letter}
          </span>
        ))}
        <span
          className="inline-block animate-logo-dot text-leaf"
          style={{ animationDelay: `${3 * LETTER_STEP_MS + 80}ms` }}
        >
          .
        </span>
      </p>
    </div>
  );
}
