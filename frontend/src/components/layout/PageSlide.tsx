import { createContext, useContext, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

// The order pages come in, for which way a move slides: later pages arrive
// from the right, earlier ones from the left. The public pages follow the
// way a visitor goes (home, then logging in or signing up, then the small
// print) and the app's pages follow the navbar. Anything not listed (a post,
// the admin portal, a page that doesn't exist) counts as deeper than all of
// them.
const ORDER = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/privacy",
  "/terms",
  "/feed",
  "/create",
  "/my-posts",
  "/my-requests",
  "/profile",
];
const rank = (path: string) => {
  const i = ORDER.indexOf(path);
  return i === -1 ? ORDER.length : i;
};

type Slide = { forward: boolean; navigated: boolean };
const SlideContext = createContext<Slide>({ forward: true, navigated: false });

// Works out the direction once, above every route, so it survives moving
// between pages that live in different parts of the route tree (home to log
// in, the app to the home page). `navigated` is false until the first move:
// opening or refreshing a page shouldn't slide it in.
export function SlideProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [seen, setSeen] = useState({ path: pathname, forward: true, navigated: false });
  if (seen.path !== pathname) {
    setSeen({ path: pathname, forward: rank(pathname) >= rank(seen.path), navigated: true });
  }
  return <SlideContext.Provider value={seen}>{children}</SlideContext.Provider>;
}

// A page arriving after a navigation slides in from the side it sits on, a
// short 24px move with a fade (`page-in-*` in index.css). Short, because
// people move between pages all the time [01 §7]. Only the new page animates;
// the old one is already gone. Sideways overflow is clipped so the move never
// adds a scrollbar; `clip`, unlike `hidden`, leaves sticky elements working.
export function PageSlide({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { forward, navigated } = useContext(SlideContext);
  return (
    <div key={pathname} className={cn("overflow-x-clip", navigated && (forward ? "page-in-right" : "page-in-left"))}>
      {children}
    </div>
  );
}
