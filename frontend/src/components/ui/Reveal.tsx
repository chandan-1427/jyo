import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { slideFromStart, usePresence } from "@/lib/motion";

// Content that appears and disappears with a choice (a checkbox that reveals
// what it does, a card that's no longer needed), instead of popping in and
// shoving the page about. It uses the app's one in-and-out motion
// (lib/motion.ts): slides in from the right and fades over 300ms while the
// space it needs opens, and leaves the same way over 500ms. The space opens as
// a grid row going from 0fr to 1fr, which animates a real height without
// measuring it; the entrance is an @starting-style transition, so there's no
// extra render to start it.
//
// It's kept in the page for the length of the exit, then removed, so what it
// holds (a half-typed number) starts fresh next time. While it leaves it's
// inert. The gap prop is the space above the content; it lives inside, so it
// closes with the rest instead of leaving a jump at the end.
export function Reveal({
  show,
  gap = "pt-3",
  className,
  children,
}: {
  show: boolean;
  gap?: string;
  // On the outer element. A negative top margin equal to the parent's gap
  // (with the same space as `gap`) keeps the parent's gap from outliving the
  // exit and jumping when the content is finally removed.
  className?: string;
  children: ReactNode;
}) {
  const present = usePresence(show);
  // Content that is already open when this mounts (the page came back with
  // the box ticked, or a card was swapped for another with the same box) is
  // simply there; only a change after that is animated in.
  const [startedShown] = useState(show);
  const [hidSince, setHidSince] = useState(false);
  if (!show && !hidSince) setHidSince(true);
  const animateIn = !startedShown || hidSince;
  if (!present) return null;

  return (
    <div
      inert={!show}
      className={cn(
        className,
        "grid transition-[grid-template-rows,opacity,translate] ease-(--ease-settle) motion-reduce:transition-none",
        show
          ? `grid-rows-[1fr] translate-x-0 opacity-100 duration-(--motion-in) ${animateIn ? `${slideFromStart("right")} starting:grid-rows-[0fr]` : ""}`
          : "grid-rows-[0fr] translate-x-3 opacity-0 duration-(--motion-out)"
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className={gap}>{children}</div>
      </div>
    </div>
  );
}
