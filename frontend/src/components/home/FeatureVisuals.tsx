import { ArrowRight, Bell, Clock, Lock, MapPin, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

// Small pictures of what each feature looks like, built in markup so they
// match the real type and colours, stay sharp and reflow. Each sits beside
// text that already says what it shows, so they're hidden from screen readers.
// The accent is kept for the one part that carries the meaning [07].

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex h-40 items-center justify-center overflow-hidden rounded-xl bg-canvas p-4 in-data-[mode=light]:bg-[color-mix(in_oklab,var(--color-canvas),var(--color-fg)_4%)]", className)}
    >
      {children}
    </div>
  );
}

const MINI = "rounded-2xl bg-raised ring-1 ring-inset ring-fg/[0.08]";

export function PostVisual() {
  return (
    <Frame>
      <div className={cn(MINI, "w-44 overflow-hidden")}>
        <div className="grid h-16 place-items-center bg-lifted text-fg-subtle">
          <UtensilsCrossed className="size-6" />
        </div>
        <div className="p-3">
          <div className="h-2 w-28 rounded-full bg-fg/20" />
          <div className="mt-2 h-2 w-20 rounded-full bg-fg/10" />
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-fg-muted tabular-nums">
            <Clock className="size-3.5 text-leaf" />
            Pickup 7 to 9 pm
          </p>
        </div>
      </div>
    </Frame>
  );
}

export function NearbyVisual() {
  return (
    <Frame>
      <svg viewBox="-100 -64 200 128" className="h-full w-auto">
        {[26, 46, 64].map((r, i) => (
          <circle key={r} r={r} fill="none" strokeWidth="1.5" className={i === 2 ? "stroke-leaf" : "stroke-fg/20"} strokeDasharray={i === 2 ? "5 5" : undefined} />
        ))}
        <circle r="5" className="fill-leaf" />
        {[
          [-30, -14],
          [22, 24],
          [34, -22],
          [-12, 36],
        ].map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="3.5" className="fill-fg-muted" />
        ))}
      </svg>
      <span className="ml-3 shrink-0 whitespace-nowrap rounded-full bg-raised px-2.5 py-1 text-xs font-medium text-fg-muted tabular-nums ring-1 ring-inset ring-fg/[0.08]">
        Within 20 km
      </span>
    </Frame>
  );
}

export function ChooseVisual() {
  return (
    <Frame>
      <div className={cn(MINI, "w-52 p-2.5")}>
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-lifted pt-1 text-sm leading-none font-semibold text-fg">A</span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg">Akhil</p>
            <p className="text-xs text-fg-muted tabular-nums">Can come in 15 min</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-semibold">
          <span className="rounded-md bg-leaf py-1.5 text-canvas">Yes</span>
          <span className="rounded-md py-1.5 text-fg-muted ring-1 ring-inset ring-fg/15">No</span>
        </div>
      </div>
    </Frame>
  );
}

export function PrivacyVisual() {
  const pill = "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium";
  return (
    <Frame className="flex-col gap-2.5">
      <span className={cn(pill, "bg-raised text-fg-muted ring-1 ring-inset ring-fg/[0.08]")}>
        <Lock className="size-3.5" />
        Hidden from everyone
      </span>
      <ArrowRight className="size-4 rotate-90 text-fg-subtle" />
      <span className={cn(pill, "bg-leaf/10 text-leaf")}>
        <MapPin className="size-3.5" />
        Shown only to Akhil
      </span>
    </Frame>
  );
}

export function TimerVisual() {
  const R = 40;
  const C = 2 * Math.PI * R;
  return (
    <Frame>
      <div className="relative size-28">
        <svg viewBox="-50 -50 100 100" className="size-full -rotate-90">
          <circle r={R} fill="none" strokeWidth="6" className="stroke-fg/10" />
          <circle r={R} fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * 0.25} className="stroke-leaf" />
        </svg>
        <span className="absolute inset-0 grid place-items-center font-display text-xl font-semibold text-fg tabular-nums">
          15:00
        </span>
      </div>
    </Frame>
  );
}

export function AlertVisual() {
  return (
    <Frame className="flex-col gap-2">
      <div className={cn(MINI, "flex w-56 items-center gap-3 p-2.5")}>
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-leaf/10 text-leaf">
          <Bell className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg">Someone asked for your food</p>
          <p className="text-xs text-fg-subtle">Jyo, now</p>
        </div>
      </div>
      <div className={cn(MINI, "w-56 p-3 opacity-50")}>
        <div className="h-2 w-32 rounded-full bg-fg/20" />
      </div>
    </Frame>
  );
}
