import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import {
  fetchNotifications,
  markNotificationsRead,
  notificationsKey,
  type Notification,
} from "@/lib/api/queries/notifications";
import { BASE_URL } from "@/lib/api/api";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { slideClasses } from "@/lib/motion";
import { Logo } from "../ui/Logo";
import { Avatar } from "../ui/Avatar";
import { BellIcon, FeedIcon, MyPostsIcon, MyRequestsIcon, PostFoodIcon, ProfileIcon } from "./NavIcons";

const NAV_LINKS = [
  { label: "Feed", path: "/feed" },
  { label: "Post food", path: "/create" },
  { label: "My posts", path: "/my-posts" },
  { label: "My requests", path: "/my-requests" },
];

// Icons only on phones; the labels are for screen readers. Profile is last
// and drawn separately (it shows your photo).
const MOBILE_TABS = [
  { label: "Feed", path: "/feed", icon: FeedIcon },
  { label: "Post food", path: "/create", icon: PostFoodIcon },
  { label: "My posts", path: "/my-posts", icon: MyPostsIcon },
  { label: "My requests", path: "/my-requests", icon: MyRequestsIcon },
  { label: "Profile", path: "/profile", icon: null },
];

export default function Navbar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  // Counts notifications pushed while the page is open; each one rings the bell.
  const [rings, setRings] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: notifications = [] } = useQuery({
    queryKey: notificationsKey,
    queryFn: fetchNotifications,
    enabled: !!user,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Opening the panel only shows what's new; a notification counts as read
  // once it's clicked (or all at once with "Mark all as read").
  const markRead = (id?: string) =>
    markNotificationsRead(
      queryClient,
      (n) => id === undefined || n.id === id,
      id ? `/notifications/${id}/read` : "/notifications/read-all"
    );

  const toggleNotifications = () => setOpen(!open);

  // Close on a click outside the bell and its panel, or on Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!user) return;

    const source = new EventSource(`${BASE_URL}/notifications/stream`, {
      withCredentials: true,
    });

    source.addEventListener("notification", (e: MessageEvent<string>) => {
      const newNotif = JSON.parse(e.data) as Notification;
      queryClient.setQueryData(notificationsKey, (prev: Notification[] = []) => [newNotif, ...prev]);
      setRings((n) => n + 1);
      // Every notification is about a post (a request came in, was approved,
      // ...), so if that post's page is open it updates in place. This also
      // covers demo posts, which send no "feed" event.
      if (newNotif.postId) queryClient.invalidateQueries({ queryKey: ["posts", newNotif.postId] });
      // Approved, declined and expired are all about your requests too.
      queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
    });

    // A post was added or changed somewhere. Refetches whichever post lists
    // or post page is on screen (the feed, My posts, an open post); anything
    // else is just marked stale for the next visit.
    const refreshFeed = () => queryClient.invalidateQueries({ queryKey: ["posts"] });
    source.addEventListener("feed", refreshFeed);

    // EventSource reconnects on its own after a drop (every backend deploy
    // drops it); catch up on anything missed while disconnected, posts and
    // notifications alike (skipping the very first connect).
    let connectedBefore = false;
    source.addEventListener("open", () => {
      if (connectedBefore) {
        refreshFeed();
        queryClient.invalidateQueries({ queryKey: notificationsKey });
      }
      connectedBefore = true;
    });

    return () => {
      source.close();
    };
  }, [user, queryClient]);

  const isActive = (path: string) => location.pathname === path;
  const current = (path: string) => (isActive(path) ? "page" : undefined);

  // One whose post was deleted has nowhere to go, so clicking it only marks
  // it read and the panel stays open.
  const openNotification = (n: Notification) => {
    if (!n.read) markRead(n.id);
    if (!n.postId) return;
    setOpen(false);
    navigate(`/posts/${n.postId}`);
  };

  return (
    <>
      {/* On phones a plain bar, since the tab bar at the bottom is the glass
          layer there. From sm up the same frosted glass as that tab bar, as
          a pill floating 12px below the top, only as wide as what's in it:
          logo, links and account controls read as one group rather than
          three islands spread across a wide screen. The page scrolls on
          underneath it. */}
      <header className="sticky top-0 z-40 bg-canvas sm:pointer-events-none sm:bg-transparent sm:px-6 sm:pt-3 lg:px-10">
        <div className="relative flex h-14 items-center justify-between gap-6 px-4 sm:pointer-events-auto sm:mx-auto sm:gap-8 sm:w-fit sm:rounded-full sm:bg-canvas/70 sm:pr-2.5 sm:pl-6 sm:ring-1 sm:ring-inset sm:ring-fg/[0.08] sm:backdrop-blur-lg sm:backdrop-saturate-150 sm:supports-[not(backdrop-filter:blur(0))]:bg-canvas/95 sm:[@media(prefers-reduced-transparency:reduce)]:bg-canvas/95">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 hidden rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] sm:block" />
          <Logo to="/feed" className="translate-y-0.5 font-display text-2xl text-fg [&>span]:text-leaf" />

          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                aria-current={current(link.path)}
                className="rounded-md px-3 py-1.5 text-[15px] font-medium text-fg-muted transition-colors hover:text-fg aria-[current=page]:text-leaf focus-visible:outline-2 focus-visible:outline-leaf"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {/* Notifications */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={toggleNotifications}
                aria-expanded={open}
                aria-haspopup="true"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                className="group/bell relative grid size-11 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-raised hover:text-fg aria-expanded:text-fg focus-visible:outline-2 focus-visible:outline-leaf sm:size-9"
              >
                {/* Pressing shrinks the bell at once, as on the tab bar. Unread
                    shows as a dot on the bell, not a count; the exact number is
                    in the label for screen readers and in the list. */}
                <span className="flex transition-[scale] duration-150 ease-out group-active/bell:scale-90 motion-reduce:transition-none">
                  <BellIcon active={open} dot={unreadCount > 0} ringKey={rings} className="size-6 sm:size-5" />
                </span>
              </button>

              {/* Always in the page so it can animate out: it slides down
                  from the bell over 300ms and leaves over 500ms, like the
                  other panels. `invisible` keeps it out of the tab order once
                  gone. Compact on phones, where it nearly fills the screen;
                  on wider screens the text matches the rest of the app's sizes. */}
              <div
                className={cn(
                  "absolute right-0 top-full z-50 mt-4 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl bg-raised shadow-lift ring-1 ring-inset ring-fg/[0.06] sm:w-96",
                  slideClasses(open, "top")
                )}
              >
                  <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-1 sm:px-5 sm:pt-4 sm:pb-2">
                    <p className="text-sm font-semibold text-fg sm:font-display sm:text-lg">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markRead()}
                        className="-mr-2 cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf sm:text-[13px]"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-4 pt-2 pb-6 text-sm text-fg-subtle sm:px-5 sm:pb-7 sm:text-[15px]">No notifications yet.</p>
                  ) : (
                    <ul className="max-h-80 overflow-y-auto pb-2 sm:max-h-[26rem]">
                      {notifications.map((n) => {
                        const body = (
                          <>
                            {/* Centred on the message's first line. */}
                            <span
                              className={cn(
                                "mt-1.5 size-1.5 shrink-0 rounded-full sm:mt-[7px] sm:size-2",
                                n.read ? "bg-transparent" : "bg-leaf"
                              )}
                              aria-hidden="true"
                            />
                            <span className="min-w-0">
                              <span
                                className={cn(
                                  "block text-sm leading-snug text-pretty sm:text-[15px] sm:leading-[22px]",
                                  n.read ? "text-fg-muted" : "text-fg"
                                )}
                              >
                                {/* The dot and brighter text, in words for screen readers. */}
                                {!n.read && <span className="sr-only">Unread: </span>}
                                {n.message}
                              </span>
                              <span className="mt-0.5 block text-xs text-fg-subtle tabular-nums sm:mt-1 sm:text-[13px]">
                                {formatDateTime(n.createdAt)}
                              </span>
                            </span>
                          </>
                        );
                        return (
                          <li key={n.id}>
                            {n.postId || !n.read ? (
                              <button
                                type="button"
                                onClick={() => openNotification(n)}
                                className="flex w-full cursor-pointer gap-3 px-4 py-2.5 text-left sm:px-5 sm:py-3 transition-colors hover:bg-lifted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-leaf"
                              >
                                {body}
                              </button>
                            ) : (
                              <div className="flex gap-3 px-4 py-2.5 sm:px-5 sm:py-3">{body}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
            </div>

            {/* Profile (desktop; phones reach it from the tab bar) */}
            <Link
              to="/profile"
              aria-current={current("/profile")}
              aria-label="Your profile"
              className="hidden rounded-full ring-2 ring-fg/0 ring-offset-2 ring-offset-canvas transition-shadow duration-200 ease-out hover:ring-leaf/40 aria-[current=page]:ring-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf sm:block"
            >
              <Avatar seed={user?.id} preset={user?.avatarPreset} src={user?.avatarUrl} className="size-9" />
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile tab bar: a pill of frosted glass floating above the page, which
          scrolls on underneath it. Glass is kept to this navigation layer and
          not used on content; the tint is dark enough that the labels stay
          legible over bright food photos. Without backdrop-filter support, or
          when the system asks for less transparency, it falls back to a
          near-solid fill. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-full bg-canvas/70 shadow-lift ring-1 ring-inset ring-fg/[0.08] backdrop-blur-lg backdrop-saturate-150 supports-[not(backdrop-filter:blur(0))]:bg-canvas/95 [@media(prefers-reduced-transparency:reduce)]:bg-canvas/95 sm:hidden"
      >
        {/* A faint highlight along the top edge, where light would catch glass. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" />
        <ul className="relative flex h-14 p-1.5">
          {MOBILE_TABS.map(({ label, path, icon: Icon }) => (
            <li key={path} className="relative flex-1">
              <Link
                to={path}
                aria-current={current(path)}
                className="group/tab flex h-full items-center justify-center rounded-full text-fg-muted transition-colors aria-[current=page]:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-leaf"
              >
                {/* Pressing shrinks just the icon, at once, so the tap is felt
                    before the page changes; the target itself stays full size. */}
                <span className="flex transition-[scale] duration-150 ease-out group-active/tab:scale-90 motion-reduce:transition-none">
                  {Icon ? (
                    <Icon active={isActive(path)} />
                  ) : (
                    <ProfileIcon src={user?.avatarUrl} active={isActive(path)} />
                  )}
                </span>
                <span className="sr-only">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
