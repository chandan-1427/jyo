import { useEffect, useState } from "react";

// The one motion for things that arrive and leave: slide in a few pixels from
// the side they belong to while fading, over IN_MS; go the same way back over
// OUT_MS, slower than it came, like the settings panel. Everything that moves
// like this takes its timing from here, so changing it once changes it
// everywhere. To add it to something new:
//
//   - a block that takes space in a page (a card, a message, what a checkbox
//     reveals): wrap it in <Reveal show={…}> (components/ui/Reveal.tsx). It
//     opens the space, and removes the content after the exit.
//   - something that floats (a menu, a "Saved" tag), or stays in the page:
//     put slideClasses(show, from) on the element.
//   - something that must be taken out of the page after leaving, with timing
//     of your own: usePresence(show) says whether to keep rendering it.
//   - a menu built on the browser's Popover API (popover="auto"), which the
//     browser shows and hides itself: put popoverSlideClasses(from) on it.
//   - a native <dialog> sliding in from an edge: SettingsPanel is the pattern
//     (its own classes, but the same timing variables and OUT_MS).
//
// The durations and easing are CSS variables in index.css (--motion-in,
// --motion-out, --ease-settle); the class strings read them. JS timers need
// the same numbers in milliseconds, which are these; motion.test.ts fails if
// the two disagree.
export const IN_MS = 300;
export const OUT_MS = 500;

// Where something comes from, and goes back to. Written out in full so
// Tailwind finds the class names.
const FROM = {
  right: "translate-x-3",
  left: "-translate-x-3",
  top: "-translate-y-2",
  bottom: "translate-y-2",
} as const;

const FROM_AT_START = {
  right: "starting:translate-x-3",
  left: "starting:-translate-x-3",
  top: "starting:-translate-y-2",
  bottom: "starting:translate-y-2",
} as const;

// The same, for a popover's own open state (`open:` is :popover-open).
const FROM_AT_POPOVER_START = {
  right: "starting:open:translate-x-3",
  left: "starting:open:-translate-x-3",
  top: "starting:open:-translate-y-2",
  bottom: "starting:open:translate-y-2",
} as const;

export type SlideFrom = keyof typeof FROM;

const SLIDE =
  "transition-[opacity,translate,visibility] ease-(--ease-settle) motion-reduce:transition-none";

// Shown: in place, over IN_MS. Hidden: out of sight, shifted towards `from`,
// over OUT_MS, and `invisible` so it leaves the tab order and the
// accessibility tree once it has gone (visibility changes at the start of an
// opening and the end of a closing). Hidden stays in the page, so it can
// animate out and in again; to remove it afterwards, see usePresence.
export function slideClasses(show: boolean, from: SlideFrom = "right") {
  return show
    ? `${SLIDE} visible translate-x-0 translate-y-0 opacity-100 duration-(--motion-in)`
    : `${SLIDE} invisible opacity-0 duration-(--motion-out) ${FROM[from]}`;
}

// For a popover="auto" element. The browser hides it with display: none, which
// would cut an exit short, so display and overlay (what keeps it in the top
// layer) are transitioned too, discretely: they switch at the end of the exit
// and the start of the entrance. The closed state is the base style, the open
// state is `open:`, and the entrance starts from the closed look. It can't be
// pressed while it leaves.
export function popoverSlideClasses(from: SlideFrom = "top") {
  return [
    "transition-[opacity,translate,display,overlay] transition-discrete ease-(--ease-settle) motion-reduce:transition-none",
    "pointer-events-none opacity-0 duration-(--motion-out)",
    FROM[from],
    "open:pointer-events-auto open:translate-x-0 open:translate-y-0 open:opacity-100 open:duration-(--motion-in)",
    FROM_AT_POPOVER_START[from],
    "starting:open:opacity-0",
  ].join(" ");
}

// The entrance for something that mounts already shown: it starts hidden (an
// @starting-style) and transitions to its place.
export function slideFromStart(from: SlideFrom = "right") {
  return `${FROM_AT_START[from]} starting:opacity-0`;
}

// Whether to keep rendering something that should animate out before it's
// removed: true while it's shown, and for OUT_MS after it stops being. Use it
// with slideClasses; <Reveal> already does.
export function usePresence(show: boolean) {
  const [present, setPresent] = useState(show);
  const [wasShown, setWasShown] = useState(show);
  if (show !== wasShown) {
    setWasShown(show);
    if (show) setPresent(true);
  }
  useEffect(() => {
    if (show || !present) return;
    const timer = setTimeout(() => setPresent(false), OUT_MS);
    return () => clearTimeout(timer);
  }, [show, present]);
  return present;
}
