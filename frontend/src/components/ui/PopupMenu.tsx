import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { slideClasses, type SlideFrom } from "@/lib/motion";

export type PopupMenuItem = { label: string; icon: ReactNode; onSelect: () => void; danger?: boolean };

type Trigger = { ref: RefObject<HTMLButtonElement | null>; open: boolean; toggle: () => void; menuId: string };

// Where the panel sits and which way it slides in from (and back out to).
const PLACEMENTS = {
  // Beside the trigger, at its bottom corner: the profile photo.
  beside: { place: "absolute bottom-0 left-full ml-3", from: "left" },
  // Under the trigger, lined up with its right edge: a header's ⋮ button.
  "below-end": { place: "absolute top-full right-0 mt-2", from: "top" },
} as const satisfies Record<string, { place: string; from: SlideFrom }>;

// A small menu opened from a button of your own: the profile photo's
// Change / Remove, a post's ⋮ with Report and Block. The panel is always in
// the page so it can animate out: it slides in over 300ms and leaves over
// 500ms, like the settings panel. `invisible` takes it out of the tab order
// and the accessibility tree once it has gone; visibility switches at the
// start of an opening and the end of a closing.
//
// A click outside closes it, and so does Escape, handing focus back to the
// trigger; opening it with the keyboard lands on the first option, and the
// arrow keys move between options. Choosing an option closes it first.
//
// `trigger` draws the button, given what it needs: the ref (for returning
// focus), whether the menu is open, a toggle, and the id to point
// aria-controls at.
export function PopupMenu({
  items,
  trigger,
  placement = "beside",
  className,
  panelClassName,
}: {
  items: PopupMenuItem[];
  trigger: (state: Trigger) => ReactNode;
  placement?: keyof typeof PLACEMENTS;
  className?: string;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus();
    const onPointer = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onItemKeyDown = (e: KeyboardEvent, index: number) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    itemRefs.current[(index + step + items.length) % items.length]?.focus();
  };

  const where = PLACEMENTS[placement];

  return (
    <div ref={wrapperRef} className={cn("relative", className)}>
      {trigger({ ref: triggerRef, open, toggle: () => setOpen((v) => !v), menuId })}
      <div
        id={menuId}
        role="menu"
        className={cn(
          "z-30 w-max rounded-xl bg-lifted p-1 shadow-menu ring-1 ring-inset ring-fg/[0.08]",
          where.place,
          panelClassName,
          slideClasses(open, where.from)
        )}
      >
        {items.map((item, i) => (
          <button
            key={item.label}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            role="menuitem"
            onKeyDown={(e) => onItemKeyDown(e, i)}
            onClick={() => {
              setOpen(false);
              item.onSelect();
            }}
            className={cn(
              "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-fg/[0.06] focus-visible:bg-fg/[0.06] focus-visible:outline-none [&>svg]:size-4 [&>svg]:shrink-0",
              item.danger ? "text-danger" : "text-fg [&>svg]:text-fg-muted"
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
