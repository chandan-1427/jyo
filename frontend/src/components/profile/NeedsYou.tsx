import { Link } from "react-router-dom";
import { ChevronRight, HandHeart, Plus, Search, UtensilsCrossed } from "lucide-react";
import { usePagedList } from "@/lib/api/queries/paged";
import { cn } from "@/lib/utils";
import type { FoodPost, MyRequest } from "@/types/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const MAX_ROWS = 5;

type Row = { key: string; postId: string; title: string; photoUrl: string | null; text: string; attention: boolean };

const POST_TEXT: Partial<Record<FoodPost["status"], { text: string; attention: boolean }>> = {
  pending_approval: { text: "Someone asked for this", attention: true },
  closed: { text: "Approved, waiting for pickup", attention: false },
  open: { text: "No requests yet", attention: false },
};

const SHORTCUTS = [
  { to: "/create", label: "Post food", icon: Plus },
  { to: "/feed", label: "Find food", icon: Search },
  { to: "/my-posts", label: "My posts", icon: UtensilsCrossed },
  { to: "/my-requests", label: "My requests", icon: HandHeart },
];

// What is waiting on you right now, from both sides: posts of yours that
// someone asked for or that are waiting to be collected, and pickups you've
// been approved for. These share their data (and their refreshing) with My
// posts and My requests, which use the same lists.
function useNeedsYou() {
  const posts = usePagedList<"posts", FoodPost>({
    key: ["posts", "mine"],
    path: "/posts/mine",
    field: "posts",
    filter: "active",
    search: "",
  });
  const requests = usePagedList<"requests", MyRequest>({
    key: ["requests", "mine"],
    path: "/requests/mine",
    field: "requests",
    filter: "approved",
    search: "",
  });

  const rows: Row[] = [
    ...posts.items.flatMap((p) => {
      const state = POST_TEXT[p.status];
      return state ? [{ key: `p-${p.id}`, postId: p.id, title: p.title, photoUrl: p.photoUrl, ...state }] : [];
    }),
    ...requests.items.map((r) => ({
      key: `r-${r.id}`,
      postId: r.postId,
      title: r.postTitle,
      photoUrl: r.postPhotoUrl,
      text: "Approved, go pick it up",
      attention: true,
    })),
  ]
    .sort((a, b) => Number(b.attention) - Number(a.attention))
    .slice(0, MAX_ROWS);

  return { rows, loading: posts.isPending || requests.isPending, failed: posts.isError && requests.isError };
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-lifted text-fg-subtle">
      {src ? <img src={src} alt="" loading="lazy" className="size-full object-cover" /> : <UtensilsCrossed className="size-5" aria-hidden="true" />}
    </span>
  );
}

export function NeedsYou() {
  const { rows, loading, failed } = useNeedsYou();
  if (failed) return null;

  return (
    <Card
      title="Needs you now"
      description="Requests to answer and pickups to make."
      action={
        <Button to="/my-posts" variant="ghost" size="sm">
          All posts
        </Button>
      }
    >
      {loading ? (
        <ul className="flex flex-col gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="shimmer relative h-[4.25rem] rounded-xl bg-lifted" />
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-lifted p-5">
          <p className="text-fg-muted">Nothing is waiting on you. Got food to spare, or looking for some?</p>
          <div className="flex flex-wrap gap-3">
            <Button to="/create" iconLeft={<Plus className="size-4" aria-hidden="true" />}>
              Post food
            </Button>
            <Button to="/feed" variant="outline">
              Find food
            </Button>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.key}>
              <Link
                to={`/posts/${row.postId}`}
                className="group flex items-center gap-3 rounded-xl bg-lifted p-3 transition-colors hover:bg-lifted-top focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
              >
                <Thumb src={row.photoUrl} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">{row.title}</span>
                  <span className={cn("mt-0.5 flex items-center gap-1.5 text-sm", row.attention ? "text-fg" : "text-fg-subtle")}>
                    {row.attention && <span className="size-1.5 shrink-0 rounded-full bg-leaf" aria-hidden="true" />}
                    {row.text}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Shortcuts() {
  return (
    <Card title="Jump to">
      <ul className="grid grid-cols-2 gap-2">
        {SHORTCUTS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex h-12 items-center gap-2.5 rounded-xl bg-lifted px-4 text-[15px] font-medium text-fg transition-colors hover:bg-lifted-top focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
            >
              <Icon className="size-[18px] text-leaf" aria-hidden="true" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
