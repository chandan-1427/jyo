import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Flag, HandHeart, LayoutDashboard, Monitor, Moon, Sun, Users, UtensilsCrossed } from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { useAuth } from "@/context/AuthContext";
import { useThemePreference, useV2Theme, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/Logo";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ActivityChart, type ActivityDay } from "@/components/admin/ActivityChart";
import { PeopleTable, ReportsTable } from "@/components/admin/Moderation";
import { StatCard } from "@/components/admin/StatCard";
import { QuietChartIllustration } from "@/components/admin/illustrations";
import NotFound from "./NotFound";

type Overview = {
  people: number;
  suspended: number;
  activePosts: number;
  openReports: number;
  pickups: number;
  mealsShared: number;
  last30Days: {
    people: { now: number; before: number };
    posts: { now: number; before: number };
    requests: { now: number; before: number };
  };
};

type Section = "overview" | "reports" | "people";
type Range = "7" | "30" | "90";

const SECTIONS: { value: Section; label: string; icon: typeof Flag }[] = [
  { value: "overview", label: "Overview", icon: LayoutDashboard },
  { value: "reports", label: "Reports", icon: Flag },
  { value: "people", label: "People", icon: Users },
];

const RANGES: { value: Range; label: string }[] = [
  { value: "90", label: "3 months" },
  { value: "30", label: "30 days" },
  { value: "7", label: "7 days" },
];

const stagger = (i: number) => ({ animationDelay: `${i * 50}ms` });

function ActivityCard({ style }: { style: CSSProperties }) {
  const [range, setRange] = useState<Range>("30");
  const { data } = useQuery<{ days: ActivityDay[] }>({
    queryKey: ["admin", "activity", range],
    queryFn: () => apiFetch(`/admin/activity?days=${range}`),
  });

  return (
    <section style={style} className="rounded-2xl bg-raised p-5 ring-1 ring-inset ring-fg/[0.06] motion-safe:animate-enter">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Posts and requests</h2>
          <p className="text-sm text-fg-subtle">Per day, in Indian time</p>
        </div>
        <SegmentedControl label="Time range" options={RANGES} value={range} onChange={setRange} />
      </div>
      {!data ? (
        <div className="h-[268px]" aria-hidden="true" />
      ) : data.days.some((d) => d.posts || d.requests) ? (
        <ActivityChart days={data.days} />
      ) : (
        <div className="flex h-[268px] flex-col items-center justify-center text-center motion-safe:animate-enter">
          <QuietChartIllustration className="w-32" />
          <p className="mt-3 font-display text-lg font-semibold">Quiet so far</p>
          <p className="mt-1 text-fg-muted">
            No posts or requests in the last {RANGES.find((r) => r.value === range)!.label}.
          </p>
        </div>
      )}
    </section>
  );
}

function OverviewSection({ overview }: { overview?: Overview }) {
  const recent = overview?.last30Days;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          style={stagger(0)}
          icon={<Flag />}
          label="Open reports"
          value={overview?.openReports}
          alert={!!overview?.openReports}
          note={overview?.openReports ? "Waiting for you" : "Nothing waiting"}
          detail={overview?.suspended === 1 ? "1 account suspended" : `${overview?.suspended ?? 0} accounts suspended`}
        />
        <StatCard
          style={stagger(1)}
          icon={<Users />}
          label="People"
          value={overview?.people}
          trend={recent?.people}
          note={`${recent?.people.now ?? 0} joined in the last 30 days`}
        />
        <StatCard
          style={stagger(2)}
          icon={<UtensilsCrossed />}
          label="Posts, last 30 days"
          value={recent?.posts.now}
          trend={recent?.posts}
          note={`${overview?.activePosts ?? 0} still available or waiting to be collected`}
        />
        <StatCard
          style={stagger(3)}
          icon={<HandHeart />}
          label="Meals shared"
          value={overview?.mealsShared}
          note={`From ${overview?.pickups ?? 0} pickups`}
        />
      </div>
      <ActivityCard style={stagger(4)} />
    </div>
  );
}

const SIDEBAR_KEY = "jyo.admin.sidebar";

// Open or closed, remembered on this browser only. Storage can be missing
// or refuse (private windows), in which case it simply starts open.
function useSidebar() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) !== "closed";
    } catch {
      return true;
    }
  });
  const toggle = () =>
    setOpen((was) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, was ? "closed" : "open");
      } catch {
        // Not remembered, still toggled.
      }
      return !was;
    });

  // Ctrl+B (Cmd+B on a Mac), as in most apps with a sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return [open, toggle] as const;
}

const THEME_CYCLE: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

// The theme switch for the sidebar: the full toggle while it's open, and
// while it's a strip of icons (too narrow for three segments) one button that
// shows the theme and steps to the next on each press. Both stay in the page
// and cross-fade, so nothing is added or removed while the sidebar moves.
function SidebarTheme({ open }: { open: boolean }) {
  const [preference, setPreference] = useThemePreference();
  const at = THEME_CYCLE.findIndex((t) => t.value === preference);
  const next = THEME_CYCLE[(at + 1) % THEME_CYCLE.length];
  const { icon: Icon, label } = THEME_CYCLE[at];
  const swap = "transition-opacity duration-200 motion-reduce:transition-none";
  return (
    <div className="relative h-10">
      <div inert={!open} className={cn("absolute inset-y-0 left-2 flex items-center", swap, !open && "opacity-0")}>
        <ThemeToggle />
      </div>
      <button
        type="button"
        inert={open}
        onClick={() => setPreference(next.value)}
        title={`Theme: ${label}. Switch to ${next.label}`}
        aria-label={`Theme: ${label}. Switch to ${next.label}`}
        className={cn(
          "absolute inset-0 flex cursor-pointer items-center justify-center rounded-xl text-fg-muted hover:bg-fg/5 hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf",
          swap,
          open && "opacity-0"
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

// Jyo's admin portal: a sidebar on wide screens (collapsible to icons), a
// section switch on phones. Its own bundle (App.tsx loads it lazily), so nobody but an admin downloads
// it. The server refuses everyone else too; this only spares them the page.
export default function Admin() {
  useV2Theme();
  const { user } = useAuth();
  const [section, setSection] = useState<Section>("overview");
  // Which way a switch slides: towards the section's place in the list.
  const [shown, setShown] = useState<{ section: Section; forward: boolean | null }>({ section, forward: null });
  if (shown.section !== section) {
    const order = (s: Section) => SECTIONS.findIndex((x) => x.value === s);
    setShown({ section, forward: order(section) >= order(shown.section) });
  }
  const [sidebarOpen, toggleSidebar] = useSidebar();
  const fade = !sidebarOpen && "opacity-0";
  const { data: overview } = useQuery<Overview>({
    queryKey: ["admin", "overview"],
    queryFn: () => apiFetch("/admin/overview"),
    enabled: !!user?.isAdmin,
  });

  if (!user?.isAdmin) return <NotFound />;

  const current = SECTIONS.find((s) => s.value === section)!;

  return (
    <div
      style={{ "--sidebar-w": sidebarOpen ? "15rem" : "4.5rem" } as CSSProperties}
      className="min-h-dvh bg-canvas text-fg lg:grid lg:bg-(image:--admin-shell) lg:bg-fixed lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)] motion-safe:lg:transition-[grid-template-columns] motion-safe:lg:duration-300 motion-safe:lg:ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {/* Grain over the whole gradient, from the sidebar to the page's edges,
          and under the page's own card, which comes later and is positioned.
          Only where the gradient is (lg and up). */}
      <span aria-hidden="true" className="noise-overlay fixed inset-0 hidden lg:block" />

      {/* Collapsed, it's a strip of icons. Every icon stays where it was and
          the words fade and are clipped. They stay readable to screen
          readers, and each icon names itself on hover. */}
      <aside id="admin-sidebar" className="hidden overflow-hidden lg:sticky lg:top-0 lg:block lg:h-dvh">
        <div className="relative flex h-full flex-col gap-6 p-4">
          {/* Fixed in place, a little in from the sidebar edge: it never moves or
              resizes as the sidebar opens and closes. */}
          <div className="flex w-max shrink-0 items-baseline pt-1 pl-1.5 whitespace-nowrap">
            <Logo className="font-display text-2xl text-fg [&>span]:text-leaf" />
          </div>
          <nav aria-label="Admin" className="flex flex-col gap-1">
            {SECTIONS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setSection(value)}
                aria-current={section === value ? "page" : undefined}
                title={sidebarOpen ? undefined : label}
                className={cn(
                  "relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-leaf",
                  section === value ? "bg-leaf/10 text-leaf" : "text-fg-muted hover:bg-fg/5 hover:text-fg"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className={cn("whitespace-nowrap transition-opacity", fade)}>{label}</span>
                {value === "reports" && !!overview?.openReports && (
                  <span
                    className={cn("absolute top-2 left-6 size-2 rounded-full bg-danger transition-opacity", sidebarOpen && "opacity-0")}
                    aria-hidden="true"
                  />
                )}
                {value === "reports" && !!overview?.openReports && (
                  <span className={cn("ml-auto shrink-0 rounded-full bg-danger/15 px-2 text-xs font-semibold whitespace-nowrap text-danger tabular-nums transition-opacity", fade)}>
                    {overview.openReports}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2">
          <SidebarTheme open={sidebarOpen} />
          <Link
            to="/feed"
            title={sidebarOpen ? undefined : "Back to Jyo"}
            className="flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-sm font-medium text-fg-muted transition-colors hover:bg-fg/5 hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
          >
            <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
            <span className={cn("whitespace-nowrap transition-opacity", fade)}>Back to Jyo</span>
          </Link>
          </div>
        </div>
      </aside>

      <div className="relative min-w-0 lg:my-2 lg:mr-2 lg:min-h-[calc(100dvh-1rem)] lg:rounded-2xl lg:bg-(image:--admin-panel) lg:ring-1 lg:ring-fg/[0.06] lg:ring-inset">
        {/* The divider between the sidebar and the page is the toggle: a thin
            strip along its edge that shows a line and an arrow on hover or
            focus. The arrow stays level with the middle of the screen as the
            page scrolls. Ctrl+B does the same. */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-controls="admin-sidebar"
          aria-expanded={sidebarOpen}
          aria-keyshortcuts="Control+B"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
          title={`${sidebarOpen ? "Close" : "Open"} sidebar (Ctrl+B)`}
          className="group/rail absolute inset-y-0 -left-2.5 z-20 hidden w-5 cursor-pointer focus-visible:outline-none lg:block"
        >
          <span className="absolute inset-y-4 left-1/2 w-px -translate-x-1/2 bg-leaf/0 transition-colors duration-200 group-hover/rail:bg-leaf/40 group-focus-visible/rail:bg-leaf/40" />
          <span className="sticky top-[calc(50dvh-0.875rem)] left-0 grid size-7 -translate-x-1 place-items-center rounded-full bg-raised text-fg-muted opacity-0 shadow-lift ring-1 ring-inset ring-fg/10 transition-[opacity,color] duration-200 group-hover/rail:text-fg group-hover/rail:opacity-100 group-focus-visible/rail:opacity-100 group-focus-visible/rail:ring-2 group-focus-visible/rail:ring-leaf motion-reduce:transition-none">
            {sidebarOpen ? <ChevronLeft className="size-4" aria-hidden="true" /> : <ChevronRight className="size-4" aria-hidden="true" />}
          </span>
        </button>
        <header className="flex items-center justify-between gap-3 border-b border-fg/[0.06] px-4 py-3 lg:hidden">
          <Logo className="font-display text-2xl text-fg [&>span]:text-leaf" />
          <Link to="/feed" className="flex items-center gap-1.5 rounded-md text-sm font-medium text-fg-muted hover:text-fg">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Jyo
          </Link>
        </header>

        <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="flex items-center gap-3 lg:hidden">
            <SegmentedControl
              label="Section"
              options={SECTIONS.map((s) => ({
                value: s.value,
                label: s.value === "reports" && overview?.openReports ? `Reports (${overview.openReports})` : s.label,
              }))}
              value={section}
              onChange={setSection}
            />
          </div>
          <h1 className="sr-only">Admin: {current.label}</h1>

          <div
            key={section}
            // Overview's cards arrive one by one themselves.
            className={cn(section !== "overview" && shown.forward !== null && (shown.forward ? "page-in-right" : "page-in-left"))}
          >
            {section === "overview" && <OverviewSection overview={overview} />}
            {section === "reports" && <ReportsTable />}
            {section === "people" && <PeopleTable suspendedCount={overview?.suspended} />}
          </div>
        </main>
      </div>
    </div>
  );
}
