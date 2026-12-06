import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { syncPush } from "@/lib/push";
import { cn } from "@/lib/utils";
import Navbar from "./Navbar";
import DemoIndicator from "./DemoIndicator";

// The navbar's order. A page not listed (a post, opened from the feed or a
// list) counts as deeper than all of them.
const ORDER = ["/feed", "/create", "/my-posts", "/my-requests", "/profile"];
const rank = (path: string) => {
  const i = ORDER.indexOf(path);
  return i === -1 ? ORDER.length : i;
};

// Shell for every logged-in page. Full width with the same side gutters as
// the phone navbar, so content lines up under the logo there; each page
// arranges its own columns rather than being boxed into a narrow centre. --header-h is the navbar's height
// (56px, plus the 12px it floats below the top from sm up), for `fill-screen`. Bottom padding on
// phones clears the floating tab bar (56px, sitting 12px up or just above
// the home indicator, plus 16px of air); while the demo indicator is
// showing, extra room keeps it from covering the last thing on the page.
// It's kept in --page-pb so `fill-screen` (index.css) can size a page to
// exactly the space left on screen.
//
// Moving between pages slides the new one in from the side it sits on, so
// going to a later tab comes from the right and back from the left. Kept
// short: people switch pages all the time [01 §7].
export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const userId = user?.id;
  useEffect(() => {
    if (userId) syncPush().catch(() => {});
  }, [userId]);

  const [seen, setSeen] = useState({ path: pathname, forward: true });
  if (seen.path !== pathname) {
    setSeen({ path: pathname, forward: rank(pathname) >= rank(seen.path) });
  }

  return (
    <div className="min-h-screen bg-canvas [--header-h:3.5rem] sm:[--header-h:4.25rem]">
      <Navbar />
      <main
        className={cn(
          "overflow-x-clip px-4 pt-2 pb-(--page-pb) sm:px-6 lg:px-10",
          user?.isDemo
            ? "[--page-pb:calc(10rem+env(safe-area-inset-bottom))] sm:[--page-pb:7rem]"
            : "[--page-pb:calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] sm:[--page-pb:3rem]"
        )}
      >
        <div key={pathname} className={seen.forward ? "page-in-right" : "page-in-left"}>
          <Outlet />
        </div>
      </main>
      <DemoIndicator />
    </div>
  );
}
