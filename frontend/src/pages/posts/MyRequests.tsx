import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ListFilter, MapPin, RotateCw, X } from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { usePagedList } from "@/lib/api/queries/paged";
import { formatDate } from "@/lib/format";
import { useV2Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import type { FoodPost, MyRequest } from "@/types/api";
import PostCard from "@/components/posts/PostCard";
import { FindFoodIllustration } from "@/components/posts/FindFoodIllustration";
import { EmptySlipIllustration } from "@/components/posts/EmptySlipIllustration";
import { LoadMore } from "@/components/posts/LoadMore";
import { PostGrid, PostGridSkeleton } from "@/components/posts/PostGrid";
import { Button, ToolbarButton } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListSection } from "@/components/ui/ListSection";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { SearchField } from "@/components/ui/TextField";

// A request's stages, from the picker's side.
type Group = "waiting" | "approved" | "collected" | "declined" | "cancelled";
type Filter = "all" | Group;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "waiting", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "collected", label: "Collected" },
  { value: "declined", label: "Declined" },
  { value: "cancelled", label: "Cancelled" },
];

const TITLES: Record<Group, string> = {
  waiting: "Waiting for an answer",
  approved: "Approved",
  collected: "Collected",
  declined: "Declined",
  cancelled: "Cancelled",
};

// Shown when a filter has nothing in it (without a search narrowing it).
const NOTHING_IN: Record<Group, string> = {
  waiting: "Nothing waiting for an answer",
  approved: "No approved pickups right now",
  collected: "Nothing collected yet",
  declined: "None of your requests were declined",
  cancelled: "You haven't cancelled any requests",
};

// Where a request stands, from the picker's side. An approved pickup is the
// one thing waiting on them, so only that is marked for attention.
function describe(r: MyRequest): { group: Group; text: string; attention?: boolean } {
  if (r.status === "pending") return { group: "waiting", text: "Waiting for their answer" };
  if (r.status === "approved") {
    if (r.postStatus === "completed") return { group: "collected", text: "Collected" };
    return { group: "approved", text: "Approved, go pick it up", attention: true };
  }
  if (r.status === "cancelled") return { group: "cancelled", text: "You cancelled" };
  if (r.status === "withdrawn") return { group: "cancelled", text: "You couldn't make it" };
  if (r.status === "missed") return { group: "declined", text: "Called off: they said you didn't arrive" };
  if (r.status === "timed_out") return { group: "declined", text: "No answer in time" };
  // The expiry job also marks a waiting request declined when time runs out;
  // the card says which it was.
  return { group: "declined", text: r.postStatus === "expired" ? "Ran out of time before an answer" : "Declined" };
}

// The request's post in the shape PostCard takes.
const asPost = (r: MyRequest): FoodPost => ({
  id: r.postId,
  title: r.postTitle,
  description: r.postDescription,
  photoUrl: r.postPhotoUrl,
  pickupWindowStart: r.pickupWindowStart,
  pickupWindowEnd: r.pickupWindowEnd,
  diet: r.postDiet,
  servings: r.postServings,
  cookedAt: r.postCookedAt,
  bringContainer: r.postBringContainer,
  status: r.postStatus,
  isDemo: r.isDemo,
  createdAt: r.createdAt,
});

const findFoodButton = (
  <Button to="/feed" iconLeft={<MapPin className="size-4" aria-hidden="true" />}>
    Find food
  </Button>
);

export default function MyRequests() {
  useV2Theme();
  const queryClient = useQueryClient();
  // Opens on Waiting: the requests still in play, rather than everything
  // you've ever asked for.
  const [filter, setFilter] = useState<Filter>("all");
  const [searchText, setSearchText] = useState("");
  const [cancelling, setCancelling] = useState<MyRequest | null>(null);

  // Filtered, searched and ordered on the server (approved pickups first,
  // then waiting, each soonest-ending first; the rest newest first), a page
  // at a time.
  const list = usePagedList<"requests", MyRequest>({
    key: ["requests", "mine"],
    path: "/requests/mine",
    field: "requests",
    filter,
    search: searchText,
  });
  const requests = list.items;
  const searching = list.searchTerm.length > 0;

  // In "All" every card says where it stands. Under its own heading that
  // would mostly repeat the heading, so a finished request says when it was
  // made instead; a declined one keeps its reason (declined, or out of time).
  const statusOf = (r: MyRequest) => {
    const d = describe(r);
    if (filter === "all" || d.group === "waiting" || d.group === "approved" || d.group === "declined") return d;
    return { text: `Requested ${formatDate(r.createdAt)}` };
  };

  const card = (r: MyRequest) => (
    <PostCard
      key={r.id}
      post={asPost(r)}
      grain
      status={statusOf(r)}
      // A request still waiting can be taken back from its card. The invisible
      // ::after widens its hit area towards a finger's 44px.
      action={
        r.status === "pending" && (
          <button
            type="button"
            onClick={() => setCancelling(r)}
            aria-label={`Cancel your request for "${r.postTitle}"`}
            className="relative grid size-9 cursor-pointer place-items-center after:absolute after:-inset-1.5 rounded-lg bg-canvas/85 text-fg-muted ring-1 ring-inset ring-fg/[0.08] backdrop-blur-sm transition-colors hover:text-danger focus-visible:outline-2 focus-visible:outline-leaf"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )
      }
    />
  );

  const nothingHere =
    requests.length === 0 &&
    (searching ? (
      <EmptyState
        art={<EmptySlipIllustration className="-mt-2 mb-1 w-36 sm:w-44" />}
        title={`Nothing matches "${list.searchTerm}"`}
        actions={
          <Button variant="secondary" onClick={() => setSearchText("")}>
            Clear search
          </Button>
        }
      >
        <p>Search looks in the titles and descriptions of the food you asked for.</p>
      </EmptyState>
    ) : (
      filter !== "all" && (
        <EmptyState
          art={<EmptySlipIllustration className="-mt-2 mb-1 w-36 sm:w-44" />}
          title={NOTHING_IN[filter]}
          actions={
            <Button variant="secondary" onClick={() => setFilter("all")}>
              Show all requests
            </Button>
          }
        />
      )
    ));

  // The grid, the next page loading under it, and a dimmed look while a new
  // filter or search replaces what's showing.
  const grid = (
    <div className={cn("transition-opacity duration-150", list.isPlaceholderData && "opacity-60")}>
      <PostGrid>{requests.map(card)}</PostGrid>
      <LoadMore
        hasNextPage={list.hasNextPage}
        isFetchingNextPage={list.isFetchingNextPage}
        failed={list.isFetchNextPageError}
        fetchNextPage={list.fetchNextPage}
        label="Loading more requests"
      />
    </div>
  );

  return (
    <div className="fill-screen text-fg">
      {/* On phones the page name leads, above the search; from sm up the nav
          already says which page this is, so it is for screen readers only. */}
      <h1 className="mb-4 font-display text-2xl font-semibold sm:sr-only sm:m-0">My requests</h1>
      {list.total > 0 && (
        // One line, all 44px tall, at the right on wider screens. On phones
        // the filter and Find food shrink to icons so the search keeps room.
        <div className="mb-6 flex items-center gap-2 sm:justify-end">
          <SearchField
            label="Search your requests"
            placeholder="Search your requests"
            value={searchText}
            onChange={setSearchText}
            className="min-w-0 flex-1 sm:w-72 sm:flex-none"
          />
          {/* Six stages are too many for a row of buttons. Each shows how
              many requests it has (of those matching the search). */}
          <SelectMenu
            label="Show requests"
            icon={<ListFilter />}
            options={FILTERS.map((f) => ({ ...f, count: list.counts[f.value] ?? 0 }))}
            value={filter}
            onChange={setFilter}
            compact
            className="shrink-0 sm:w-48"
          />
          <ToolbarButton to="/feed" icon={<MapPin className="size-4" aria-hidden="true" />}>
            Find food
          </ToolbarButton>
        </div>
      )}

      {list.isPending ? (
        <PostGridSkeleton />
      ) : list.error && !list.data ? (
        <EmptyState
          icon={<RotateCw />}
          title="We couldn't load your requests"
          actions={<Button onClick={() => list.refetch()}>Try again</Button>}
        >
          <p>{list.error.message}</p>
        </EmptyState>
      ) : list.total === 0 ? (
        <EmptyState
          art={<FindFoodIllustration className="-mt-2 mb-1 w-36 sm:w-44" />}
          title="You haven't asked for any food yet"
          actions={findFoodButton}
        >
          <p>Find something nearby, send a request, and it shows up here.</p>
        </EmptyState>
      ) : nothingHere ? (
        nothingHere
      ) : filter === "all" ? (
        // Everything in one grid, in the same order the groups use.
        grid
      ) : (
        <ListSection title={TITLES[filter]}>{grid}</ListSection>
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel your request?"
          description={`They won't see your request for "${cancelling.postTitle}" any more, and others can ask for it. You can ask again while it's still open.`}
          confirmLabel="Cancel request"
          busyLabel="Cancelling…"
          tone="danger"
          onConfirm={async () => {
            try {
              await apiFetch(`/requests/${cancelling.id}/cancel`, { method: "POST" });
            } finally {
              queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
              queryClient.invalidateQueries({ queryKey: ["posts"] });
            }
          }}
          onClose={() => setCancelling(null)}
        />
      )}
    </div>
  );
}
