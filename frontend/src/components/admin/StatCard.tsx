import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

// The change against the 30 days before, beside the number it belongs to:
// green for a rise, red for a fall, yellow for no change. The arrow and the
// sign say the same thing, so colour is never the only signal [23 Colour].
// Nothing when there's nothing to compare.
function Trend({ now, before }: { now: number; before: number }) {
  if (!before) return null;
  const change = Math.round(((now - before) / before) * 100);
  const [Icon, tone] =
    change > 0 ? [TrendingUp, "text-leaf"] : change < 0 ? [TrendingDown, "text-danger"] : [Minus, "text-caution"];
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-medium tabular-nums", tone)}>
      <Icon className="size-4" aria-hidden="true" />
      {change > 0 ? "+" : ""}
      {change}%<span className="sr-only"> against the 30 days before</span>
    </span>
  );
}

// Counts up from zero when a number arrives. Not when it was already loaded
// (coming back to Overview), nor for anyone who asked for less motion.
function useCountUp(target: number | undefined, duration = 600) {
  const [shown, setShown] = useState(target);
  const [loadedAtMount] = useState(target !== undefined);
  useEffect(() => {
    if (target === undefined) return;
    const instant = loadedAtMount || !target || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = instant ? 1 : Math.min((now - start) / duration, 1);
      setShown(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, loadedAtMount]);
  return shown;
}

export function StatCard({
  label,
  value,
  trend,
  note,
  detail,
  icon,
  alert,
  style,
}: {
  label: string;
  value: number | undefined;
  trend?: { now: number; before: number };
  note: string;
  detail?: string;
  icon: ReactNode;
  alert?: boolean;
  style?: CSSProperties;
}) {
  const shown = useCountUp(value);
  // One thing to read first: the number, large and heavy, with room around
  // it [26 §Negative space]. The label above it is small and quiet, the note
  // below is the one line of explanation, and the change sits on the number's
  // baseline. Size, weight and position carry the order; colour is kept for
  // the one card that needs attention [07] [23 Typography].
  return (
    <section
      style={style}
      className="flex flex-col gap-1 rounded-2xl bg-raised px-6 pt-5 pb-6 ring-1 ring-inset ring-fg/[0.06] motion-safe:animate-enter"
    >
      <p className="flex items-center gap-2 text-[13px] font-medium text-fg-muted">
        <span className={cn("flex [&>svg]:size-4", alert ? "text-danger" : "text-fg-subtle")} aria-hidden="true">
          {icon}
        </span>
        {label}
      </p>
      <div className="mt-4 flex items-baseline gap-3">
        <p className={cn("font-display text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums", alert ? "text-danger" : "text-fg")}>
          <span aria-hidden="true">{shown ?? "–"}</span>
          <span className="sr-only">{value ?? "Loading"}</span>
        </p>
        {trend && <Trend {...trend} />}
      </div>
      <div className="mt-3 text-sm leading-snug">
        <p className="text-fg-muted">{note}</p>
        {detail && <p className="mt-0.5 text-fg-subtle">{detail}</p>}
      </div>
    </section>
  );
}
