import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { HeroScene } from "@/components/home/HeroScene";

// The hero is its own dark green surface in both themes, like a photograph
// would be, so its colours are fixed here instead of coming from the theme
// tokens (which flip). Cream on this green is 13:1 and the muted line 8:1.
const CREAM = "text-[#EEF4EC]";
const MUTED = "text-[#B7CCBD]";
const PILL =
  "inline-flex h-12 items-center justify-center rounded-full px-6 text-[15px] font-semibold tracking-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EEF4EC]";

// The home page's opening: edge to edge and as tall as the screen, with the
// top bar floating over it as glass. One headline, one line saying what it is,
// two ways in, and a picture of the food that does the rest [04: restraint].
export function HomeHero({ firstVisit }: { firstVisit: boolean }) {
  const enter = (step: number): { className?: string; style?: CSSProperties } =>
    firstVisit ? { className: "motion-safe:animate-enter", style: { animationDelay: `${step * 90}ms` } } : {};

  return (
    <section id="home-hero" className="relative isolate flex min-h-[max(34rem,100dvh)] flex-col overflow-hidden bg-[#0F2A1F]">
      {/* The picture fills the lower part of the screen on a phone and the
          right 62% on wider ones, cropped (never letterboxed) to whatever
          shape that is, so no part of the hero is left empty. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[46%]",
          "sm:inset-y-0 sm:left-auto sm:h-auto sm:w-[62%]",
          enter(4).className
        )}
      >
        <HeroScene className="size-full" />
      </div>

      <div className="flex flex-1 flex-col px-6 pt-24 pb-8 sm:justify-between sm:px-10 sm:pt-28 sm:pb-12 lg:px-16 lg:pt-32 lg:pb-16">
        <div>
          <h1
            lang="te"
            className={cn(
              "max-w-[22rem] font-display text-[2.75rem] leading-[1.18] font-semibold sm:max-w-[30rem] sm:text-[3.5rem] lg:max-w-[36rem] lg:text-[4.25rem]",
              CREAM,
              enter(0).className
            )}
            style={enter(0).style}
          >
            ఎక్కువ food ఉందా? దగ్గరలో ఉన్నవారితో పంచుకోండి.
          </h1>
          <p
            className={cn("mt-5 max-w-[20rem] leading-relaxed sm:max-w-[26rem] sm:text-lg", MUTED, enter(1).className)}
            style={enter(1).style}
          >
            Have extra food? Give it to someone near you in Tirupati.
          </p>
        </div>

        <div className={cn("mt-8 sm:mt-10", enter(3).className)} style={enter(3).style}>
          <div className="flex flex-wrap gap-3">
            <Link to="/register" className={cn(PILL, "bg-[#EEF4EC] text-[#0F2A1F] hover:bg-white")}>
              I have food to share
            </Link>
            <Link
              to="/register"
              className={cn(PILL, "bg-[#0F2A1F]/70 text-[#EEF4EC] ring-1 ring-inset ring-[#EEF4EC]/25 backdrop-blur-sm hover:bg-[#0F2A1F]/90")}
            >
              I'm looking for food
            </Link>
          </div>
          <p className={cn("mt-5 font-medium", CREAM)}>
            <span className="text-[#5CC791]">Free.</span> No payment. No delivery.
          </p>
        </div>
      </div>
    </section>
  );
}
