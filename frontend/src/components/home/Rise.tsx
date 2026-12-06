import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const calm = () =>
  typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Content that rises into place the first time it scrolls into view: a short
// fade and 20px lift, once. It is for the home page, a first impression
// people see once, so it earns a flourish that a tool people use every day
// would not [01 §7]. Siblings take a `delay` a little apart so a row arrives in
// order rather than all at once [06]. With reduced motion, or without
// IntersectionObserver, everything is simply there. `translate-none`, not a
// zero translate, so nothing is left transformed afterwards.
export function Rise({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(calm);

  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown]);

  return (
    <div
      ref={ref}
      style={shown && delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        "transition-[opacity,translate] duration-700 ease-(--ease-settle) motion-reduce:transition-none",
        shown ? "translate-none opacity-100" : "translate-y-5 opacity-0",
        className
      )}
    >
      {children}
    </div>
  );
}
