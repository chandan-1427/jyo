import { useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useThemePreference, type ThemePreference } from "@/lib/theme";
import { useSegmentedDrag } from "@/lib/useSegmentedDrag";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

// System, Light or Dark as a sliding pill. Each segment is 40px on a phone
// [23 Accessibility: touch targets] and 32px with a mouse, where the pointer is
// precise [01 §12]. The pill can be dragged across, applying each theme as it
// passes over. The icons are small, so the labels live in aria-label and in
// one tooltip that follows the pointer along the toggle: it appears when you
// reach the toggle and glides between segments, with its words changing in
// place, instead of a new tooltip popping up under every icon.
export function ThemeToggle({ className }: { className?: string }) {
  const [preference, setPreference] = useThemePreference();
  const index = OPTIONS.findIndex((o) => o.value === preference);
  const { dir, dragging, choose, trackProps, knobStyle } = useSegmentedDrag(OPTIONS.length, index, (i) =>
    setPreference(OPTIONS[i].value)
  );

  // Where the tooltip is, kept while it fades out so it doesn't slide away.
  const [tip, setTip] = useState({ index: 0, visible: false });
  const frame = useRef(0);

  const show = (i: number) => {
    cancelAnimationFrame(frame.current);
    setTip((t) => {
      if (t.visible) return { index: i, visible: true };
      // Placed first and shown a frame later, so it fades in where it is
      // rather than gliding from wherever it last was.
      frame.current = requestAnimationFrame(() => setTip((n) => ({ ...n, visible: true })));
      return { index: i, visible: false };
    });
  };
  const hide = () => {
    cancelAnimationFrame(frame.current);
    setTip((t) => ({ ...t, visible: false }));
  };

  const onPointerEnter = (i: number) => (e: PointerEvent) => {
    if (e.pointerType !== "touch") show(i);
  };
  const onFocus = (i: number) => (e: FocusEvent<HTMLButtonElement>) => {
    if (e.currentTarget.matches(":focus-visible")) show(i);
  };

  return (
    <div
      role="group"
      aria-label="Theme"
      data-dragging={dragging || undefined}
      {...trackProps}
      onPointerLeave={hide}
      className={cn(
        // pan-y so vertical scrolling still works from the toggle [08].
        "group/theme relative isolate flex w-fit touch-pan-y select-none rounded-full bg-raised p-(--pad) ring-1 ring-inset ring-fg/[0.06]",
        "[--pad:0.25rem] [--seg:2.5rem] sm:[--seg:2rem]",
        className
      )}
    >
      {/* Behind the buttons, so a tap still lands on one. */}
      <span
        aria-hidden="true"
        data-dir={dir}
        data-dragging={dragging || undefined}
        style={knobStyle}
        className="theme-pill raised pointer-events-none absolute inset-y-1 -z-10 rounded-full"
      />

      {/* Centred over the hovered segment. Hidden while dragging, when the
          pill is what you're watching. All three labels are stacked and the
          current one fades in, so the words change without the box jumping. */}
      <span
        aria-hidden="true"
        data-visible={tip.visible && !dragging ? "" : undefined}
        style={{ transform: `translateX(calc(-50% + var(--seg) * ${tip.index}))` }}
        className={cn(
          "raised pointer-events-none absolute bottom-full left-[calc(var(--pad)+var(--seg)/2)] z-10 mb-2 grid rounded-md px-2 py-1 text-xs font-medium text-fg opacity-0 transition-opacity duration-100",
          "data-[visible]:opacity-100 data-[visible]:transition-[opacity,transform] data-[visible]:duration-200 data-[visible]:ease-out motion-reduce:data-[visible]:transition-none"
        )}
      >
        {OPTIONS.map(({ value, label }, i) => (
          <span
            key={value}
            className={cn(
              "col-start-1 row-start-1 text-center transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none",
              i === tip.index ? "translate-y-0 opacity-100" : "translate-y-0.5 opacity-0"
            )}
          >
            {label}
          </span>
        ))}
      </span>

      {OPTIONS.map(({ value, icon: Icon }, i) => {
        const active = i === index;
        return (
          <button
            key={value}
            type="button"
            aria-label={`Use ${value} theme`}
            aria-pressed={active}
            onClick={() => choose(i)}
            onPointerEnter={onPointerEnter(i)}
            onFocus={onFocus(i)}
            onBlur={hide}
            className={cn(
              "relative grid size-(--seg) cursor-pointer place-items-center rounded-full transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-leaf",
              active ? "text-fg" : "text-fg-subtle [@media(hover:hover)]:hover:text-fg"
            )}
          >
            <Icon aria-hidden="true" className="icon-fill size-4" fill="currentColor" fillOpacity={active ? 0.3 : 0} />
          </button>
        );
      })}
    </div>
  );
}
