import { useState, type ReactNode } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, ChefHat, Check, CheckCircle2, Clock, ExternalLink, MapPin, Maximize2, Navigation, Package, Pencil, Plus, Timer, Trash2,
  UserRound, Utensils, UtensilsCrossed, X,
} from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { useMarkPostNotificationsRead } from "@/lib/api/queries/notifications";
import { formatAgo, formatDayTime, formatPickupWindow, formatTime } from "@/lib/format";
import { foodSummary } from "@/lib/food";
import { DietMark } from "@/components/posts/FoodDetails";
import { useV2Theme } from "@/lib/theme";
import type { FoodPost, PickupRequest } from "@/types/api";
import RequestModal from "@/components/posts/RequestModal";
import { EditPostDialog } from "@/components/posts/EditPostDialog";
import { DeletePostDialog } from "@/components/posts/DeletePostDialog";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { ImageViewer } from "@/components/ui/ImageViewer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { ContactButtons, SharePhoneSetting } from "@/components/posts/PhoneShare";
import { NotificationPrompt } from "@/components/posts/NotificationPrompt";
import { Reveal } from "@/components/ui/Reveal";
import { ReportBlockActions, ReportBlockMenu } from "@/components/posts/ReportBlock";
import { PickedUpButton, ShareButton } from "@/components/posts/ShareAndThanks";

type PostDetailData = {
  post: FoodPost & { pickupLat: number | null; pickupLng: number | null };
  isPoster: boolean;
  isApprovedPicker: boolean;
  pendingRequest: PickupRequest | null;
  // The viewer's own latest request on this post, if they've made one.
  myRequest: {
    id: string;
    status: PickupRequest["status"];
    etaMinutes: number;
    answerBy: string | null;
    sharePhone: boolean;
    pickedUp: boolean;
  } | null;
  // Only to the poster, while a pickup they approved is on. approvedAt is
  // null for approvals made before the API recorded it.
  approvedPickup: {
    id: string;
    pickerName: string;
    etaMinutes: number;
    approvedAt: string | null;
    sharePhone: boolean;
  } | null;
  // The other side's number while the pickup is on, if they chose to share it.
  contact: { phone: string } | null;
  // For the poster, once the picker has said they picked it up.
  thanks: { pickerName: string; note: string | null; pickedUpAt: string } | null;
};

type Post = PostDetailData["post"];

// "Open" is the normal state, so it gets no tag; the rest change what you can do.
const STATUS_TAG: Partial<Record<FoodPost["status"], string>> = {
  pending_approval: "Requested",
  closed: "Claimed",
  completed: "Collected",
  expired: "Ended",
};

const TAG = "rounded-md bg-lifted px-2 py-1 text-xs font-medium";

// A boxed group of actions and messages. `plain` drops the box, for when the
// only thing in it is the one button and its note.
function Panel({ children, plain }: { children: ReactNode; plain?: boolean }) {
  return (
    <section
      className={
        plain
          ? "flex flex-col gap-4"
          : "flex flex-col gap-4 rounded-2xl bg-raised p-5 shadow-card ring-1 ring-inset ring-fg/[0.06]"
      }
    >
      {children}
    </section>
  );
}

// One fact about the post: an icon, a quiet label, and the value under it.
function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-fg-subtle [&>svg]:size-[18px]" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <p className="text-sm text-fg-subtle">{label}</p>
        <p className="mt-0.5 text-fg">{children}</p>
      </div>
    </div>
  );
}

function FindFoodButton() {
  return (
    <Button to="/feed" variant="secondary" fullWidth iconLeft={<MapPin className="size-4" aria-hidden="true" />}>
      Find other food
    </Button>
  );
}

function MapsButton({ lat, lng }: { lat: number; lng: number }) {
  return (
    <a
      href={`https://www.google.com/maps?q=${lat},${lng}`}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClasses({ size: "lg", fullWidth: true })}
    >
      <Navigation className="size-4" aria-hidden="true" />
      Open in Google Maps
      <ExternalLink className="size-3.5 opacity-70" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

type MyRequestOf = PostDetailData["myRequest"];

// Your own request is still waiting: say so (not "someone has already
// asked"), and let you take it back.
function WaitingPanel({ post, myRequest }: { post: Post; myRequest: NonNullable<MyRequestOf> }) {
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);

  return (
    <Panel>
      <Notice>
        {myRequest.answerBy
          ? `You asked for this. They have until ${formatTime(new Date(myRequest.answerBy))} to answer, and you'll get a notification either way.`
          : "You asked for this. Waiting for their answer; you'll get a notification either way."}
      </Notice>
      <Button variant="outline" fullWidth onClick={() => setCancelling(true)} iconLeft={<X className="size-4" aria-hidden="true" />}>
        Cancel request
      </Button>
      {cancelling && (
        <ConfirmDialog
          title="Cancel your request?"
          description="They won't see your request any more, and others can ask for it. You can ask again while it's still open."
          confirmLabel="Cancel request"
          busyLabel="Cancelling…"
          tone="danger"
          onConfirm={async () => {
            try {
              await apiFetch(`/requests/${myRequest.id}/cancel`, { method: "POST" });
            } finally {
              queryClient.invalidateQueries({ queryKey: ["posts", post.id] });
              queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
            }
          }}
          onClose={() => setCancelling(false)}
        />
      )}
    </Panel>
  );
}

// The waiting card slides in when you ask and out when you cancel (or they
// answer) — Reveal, like the settings panel — while the request button
// takes its place. `held` keeps the request the card was showing, so it
// still reads right while it leaves.
function VisitorPanel(props: { post: Post; myRequest: MyRequestOf; onRequest: () => void }) {
  const waiting =
    props.myRequest?.status === "pending" && props.post.status === "pending_approval" ? props.myRequest : null;
  const [held, setHeld] = useState(waiting);
  if (waiting && waiting !== held) setHeld(waiting);

  return (
    <div>
      <Reveal show={!!waiting} gap="">
        {held && <WaitingPanel post={props.post} myRequest={held} />}
      </Reveal>
      {!waiting && <VisitorActions {...props} />}
    </div>
  );
}

function VisitorActions({
  post,
  myRequest,
  onRequest,
}: {
  post: Post;
  myRequest: MyRequestOf;
  onRequest: () => void;
}) {
  const { status } = post;

  // The API refuses a new request from someone marked as not turning up.
  if (status === "open" && myRequest?.status === "missed") {
    return (
      <Panel>
        <Notice>They said you didn't arrive for your last pickup of this, so you can't ask for it again.</Notice>
        <FindFoodButton />
      </Panel>
    );
  }

  if (status === "open") {
    return (
      <Panel plain>
        {/* Asking again after a "no" is allowed, but they should know. */}
        {myRequest?.status === "rejected" && <Notice>They declined your last request for this.</Notice>}
        {myRequest?.status === "withdrawn" && <Notice>You said you couldn't make it last time. You can ask again.</Notice>}
        {myRequest?.status === "timed_out" && <Notice>They didn't answer your last request in time. You can ask again.</Notice>}
        <Button size="lg" fullWidth onClick={onRequest}>
          Request pickup
        </Button>
        <p className="text-sm leading-relaxed text-fg-muted">
          Once the person sharing approves, you'll see the exact pickup spot.
        </p>
      </Panel>
    );
  }

  const message =
    status === "pending_approval"
      ? "Someone has already asked for this. If the person sharing declines, it will open up again."
      : status === "expired"
        ? "The pickup time for this has ended."
        : "Someone else is picking this up.";

  return (
    <Panel>
      <Notice>{message}</Notice>
      <FindFoodButton />
    </Panel>
  );
}

function PickerPanel({
  post,
  myRequest,
  contact,
}: {
  post: Post;
  myRequest: PostDetailData["myRequest"];
  contact: PostDetailData["contact"];
}) {
  const requestId = myRequest?.id;
  const queryClient = useQueryClient();
  const [withdrawing, setWithdrawing] = useState(false);

  if (post.status === "completed") {
    return (
      <Panel>
        <Notice tone="success">You picked this up. Thanks for making sure it didn't go to waste.</Notice>
        {myRequest && !myRequest.pickedUp && (
          <PickedUpButton requestId={myRequest.id} postId={post.id} label="Say thanks" />
        )}
        <FindFoodButton />
      </Panel>
    );
  }

  if (post.status === "expired") {
    return (
      <Panel>
        <Notice>The pickup time ended before this was marked as collected.</Notice>
        <FindFoodButton />
      </Panel>
    );
  }

  return (
    <Panel>
      <Notice tone="success">Your request was approved. Head over during the pickup time.</Notice>
      {post.pickupLat != null && post.pickupLng != null && <MapsButton lat={post.pickupLat} lng={post.pickupLng} />}
      {myRequest && <PickedUpButton requestId={myRequest.id} postId={post.id} label="I picked it up" />}
      {contact && (
        <ContactButtons phone={contact.phone} message={`Hi, I'm picking up "${post.title}" from Jyo.`} />
      )}
      {myRequest && (
        <SharePhoneSetting
          requestId={myRequest.id}
          postId={post.id}
          sharing={myRequest.sharePhone}
          label={`Share my phone number with ${post.posterName ?? "them"}`}
        />
      )}
      {requestId && (
        <Button variant="outline" fullWidth onClick={() => setWithdrawing(true)} iconLeft={<X className="size-4" aria-hidden="true" />}>
          Can't make it
        </Button>
      )}
      {withdrawing && requestId && (
        <ConfirmDialog
          title="Can't make it?"
          description="They'll be told, and the food goes back in the feed for someone else nearby. You'll no longer see the pickup spot."
          confirmLabel="I can't make it"
          busyLabel="Letting them know…"
          tone="danger"
          cancelLabel="I'm still going"
          onConfirm={async () => {
            try {
              await apiFetch(`/requests/${requestId}/cancel`, { method: "POST" });
            } finally {
              queryClient.invalidateQueries({ queryKey: ["posts", post.id] });
              queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
            }
          }}
          onClose={() => setWithdrawing(false)}
        />
      )}
    </Panel>
  );
}

function PosterPanel({
  post,
  pendingRequest,
  approvedPickup,
  contact,
  thanks,
}: {
  post: Post;
  pendingRequest: PickupRequest | null;
  approvedPickup: PostDetailData["approvedPickup"];
  contact: PostDetailData["contact"];
  thanks: PostDetailData["thanks"];
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [viewingSelfie, setViewingSelfie] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [callingOff, setCallingOff] = useState(false);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["posts", post.id] });
    queryClient.invalidateQueries({ queryKey: ["posts", "mine"] });
  };
  const approve = useMutation({
    mutationFn: (requestId: string) => apiFetch(`/requests/${requestId}/approve`, { method: "POST" }),
    onSettled: refresh,
  });
  const decline = useMutation({
    mutationFn: (requestId: string) => apiFetch(`/requests/${requestId}/reject`, { method: "POST" }),
    onSettled: refresh,
  });
  const complete = useMutation({
    mutationFn: () => apiFetch(`/posts/${post.id}/complete`, { method: "POST" }),
    onSettled: refresh,
  });

  const busy = approve.isPending || decline.isPending || complete.isPending;
  const error = approve.error?.message || decline.error?.message || complete.error?.message;
  // Shown right above the buttons that caused it.
  const errorNotice = error && <Notice tone="error">{error}</Notice>;

  // Editing and deleting are only offered while nobody has asked for the
  // post (the API enforces the same); an expired post can still be deleted.
  const manageDialogs = (
    <>
      {editing && <EditPostDialog post={post} onClose={() => setEditing(false)} />}
      {deleting && (
        <DeletePostDialog
          postIds={[post.id]}
          onClose={() => setDeleting(false)}
          // Replace, so Back doesn't return to a post that no longer exists.
          onDeleted={() => navigate("/my-posts", { replace: true })}
        />
      )}
    </>
  );
  const deleteButton = (
    <Button variant="dangerSolid" onClick={() => setDeleting(true)} iconLeft={<Trash2 className="size-4" aria-hidden="true" />}>
      Delete
    </Button>
  );

  if (post.status === "open") {
    return (
      <Panel>
        <Notice>No one has asked for this yet. You'll get a notification when someone does.</Notice>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setEditing(true)} iconLeft={<Pencil className="size-4" aria-hidden="true" />}>
            Edit
          </Button>
          {deleteButton}
        </div>
        <p className="text-sm text-fg-subtle">You can edit or delete this until someone asks for it.</p>
        {manageDialogs}
      </Panel>
    );
  }

  if (post.status === "pending_approval" && pendingRequest) {
    return (
      <Panel>
        <h2 className="font-display text-lg font-semibold">Someone wants to pick this up</h2>

        <div className="flex items-center gap-4">
          {pendingRequest.selfieUrl ? (
            // The expand badge is always shown, not just on hover, so it reads
            // as "tap to enlarge" on phones too.
            <button
              type="button"
              onClick={() => setViewingSelfie(true)}
              aria-label={`View ${pendingRequest.pickerName}'s photo`}
              className="group relative size-20 shrink-0 cursor-zoom-in overflow-hidden rounded-xl bg-lifted ring-1 ring-inset ring-fg/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
            >
              <img
                src={pendingRequest.selfieUrl}
                alt=""
                className="size-full object-cover"
              />
              <span className="absolute right-1 bottom-1 grid size-6 place-items-center rounded-md bg-canvas/80 text-fg backdrop-blur-sm transition-colors group-hover:bg-canvas">
                <Maximize2 className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          ) : (
            <span className="grid size-20 shrink-0 place-items-center rounded-xl bg-lifted text-fg-subtle">
              <UserRound className="size-6" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-medium">{pendingRequest.pickerName}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-fg-muted">
              <Timer className="size-4 shrink-0" aria-hidden="true" />
              Can get there in about {pendingRequest.etaMinutes} min
            </p>
          </div>
        </div>

        {pendingRequest.answerBy && (
          <Notice>
            Answer by <span className="tabular-nums">{formatTime(new Date(pendingRequest.answerBy))}</span>. After
            that the request closes and your food goes back in the feed.
          </Notice>
        )}

        <p className="text-sm leading-relaxed text-fg-muted">
          Approving shares your exact pickup spot with them. Declining opens the post to others again. While
          they wait for your answer, the post can't be edited or deleted.
        </p>

        <SharePhoneSetting
          requestId={pendingRequest.id}
          postId={post.id}
          sharing={pendingRequest.sharePhone ?? false}
          label={`Share my phone number with ${pendingRequest.pickerName}`}
        />

        {errorNotice}

        <div className="grid grid-cols-2 gap-3">
          <Button
            loadingLabel="Approving…"
            onClick={() => approve.mutate(pendingRequest.id)}
            loading={approve.isPending}
            disabled={busy}
            iconLeft={<Check className="size-4" aria-hidden="true" />}
          >
            Approve
          </Button>
          <Button
            loadingLabel="Declining…"
            variant="outline"
            onClick={() => decline.mutate(pendingRequest.id)}
            loading={decline.isPending}
            disabled={busy}
            iconLeft={<X className="size-4" aria-hidden="true" />}
          >
            Decline
          </Button>
        </div>

        {!post.isDemo && (
          <ReportBlockActions target={{ kind: "request", id: pendingRequest.id, name: pendingRequest.pickerName }} onBlocked={refresh} />
        )}

        {viewingSelfie && pendingRequest.selfieUrl && (
          <Dialog title={pendingRequest.pickerName} onClose={() => setViewingSelfie(false)}>
            {/* Portrait, since selfies usually are; on the page colour so the
                frame stands out from the dialog's own surface. */}
            <ImageViewer
              src={pendingRequest.selfieUrl}
              alt={`Selfie of ${pendingRequest.pickerName}`}
              className="aspect-[3/4] max-h-[70vh] bg-canvas"
            />
          </Dialog>
        )}
      </Panel>
    );
  }

  if (post.status === "closed") {
    const name = approvedPickup?.pickerName ?? "The person you approved";
    return (
      <Panel>
        {approvedPickup && (
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lifted text-fg-subtle">
              <UserRound className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{approvedPickup.pickerName} is coming</p>
              <p className="text-sm text-fg-muted tabular-nums">
                {approvedPickup.approvedAt ? `Approved ${formatAgo(approvedPickup.approvedAt)}. ` : ""}
                Said about {approvedPickup.etaMinutes} min.
              </p>
            </div>
          </div>
        )}
        {contact && (
          <ContactButtons phone={contact.phone} message={`Hi, this is about "${post.title}" you're picking up on Jyo.`} />
        )}
        {approvedPickup && (
          <SharePhoneSetting
            requestId={approvedPickup.id}
            postId={post.id}
            sharing={approvedPickup.sharePhone}
            label={`Share my phone number with ${approvedPickup.pickerName}`}
          />
        )}
        <p className="leading-relaxed text-fg-muted">
          Once the food has been collected, mark it here. That also hides your pickup spot again.
        </p>
        {errorNotice}
        <Button
          loadingLabel="Saving…"
          size="lg"
          fullWidth
          onClick={() => complete.mutate()}
          loading={complete.isPending}
          disabled={busy}
          iconLeft={<CheckCircle2 className="size-4" aria-hidden="true" />}
        >
          Mark as collected
        </Button>
        <Button variant="outline" fullWidth onClick={() => setCallingOff(true)} disabled={busy}>
          They didn't come
        </Button>
        {approvedPickup && !post.isDemo && (
          <ReportBlockActions target={{ kind: "request", id: approvedPickup.id, name: approvedPickup.pickerName }} onBlocked={refresh} />
        )}
        {callingOff && (
          <ConfirmDialog
            title="Call off this pickup?"
            description={`${name} will be told, and the food goes back in the feed for others nearby. They won't be able to ask for it again.`}
            confirmLabel="Call off pickup"
            busyLabel="Calling off…"
            tone="danger"
            onConfirm={async () => {
              try {
                await apiFetch(`/posts/${post.id}/reopen`, { method: "POST" });
              } finally {
                refresh();
              }
            }}
            onClose={() => setCallingOff(false)}
          />
        )}
      </Panel>
    );
  }

  const ended = post.status === "expired";
  return (
    <Panel>
      <Notice tone={ended ? "info" : "success"}>
        {ended
          ? "The pickup time ended before anyone collected this. If you still have the food, post it again."
          : "Collected. Thanks for sharing. Your pickup spot is hidden again."}
      </Notice>
      {thanks && (
        <figure className="rounded-xl bg-lifted px-4 py-3.5">
          {thanks.note ? (
            <blockquote className="leading-relaxed text-pretty text-fg">“{thanks.note}”</blockquote>
          ) : (
            <p className="text-fg">They said thank you!</p>
          )}
          <figcaption className="mt-1.5 text-sm text-fg-subtle">{thanks.pickerName}, who picked it up</figcaption>
        </figure>
      )}
      {ended ? (
        <div className="grid grid-cols-2 gap-3">
          <Button to="/create" variant="secondary" iconLeft={<Plus className="size-4" aria-hidden="true" />}>
            Post food
          </Button>
          {deleteButton}
        </div>
      ) : (
        <Button to="/create" variant="secondary" fullWidth iconLeft={<Plus className="size-4" aria-hidden="true" />}>
          Post food
        </Button>
      )}
      {manageDialogs}
    </Panel>
  );
}


// Who can see the exact pickup spot right now, from this viewer's side. It's
// only ever shared between the poster and the approved picker while the
// pickup is on (see posts.ts); null where there's nothing useful to say.
function pickupSpotText(status: FoodPost["status"], isPoster: boolean, isApprovedPicker: boolean) {
  const waiting = status === "open" || status === "pending_approval";
  if (isPoster) {
    if (waiting) return "Shared only with the person you approve";
    if (status === "closed") return "Shared with the person you approved";
    if (status === "completed") return "Hidden again";
    return null;
  }
  if (isApprovedPicker) return status === "closed" ? "Shared with you" : null;
  return waiting ? "Shown once your request is approved" : null;
}

// Same layout as the loaded page, so nothing jumps when it arrives.
function DetailSkeleton() {
  return (
    <div className="grid gap-8 motion-safe:animate-pulse md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12" aria-hidden="true">
      <div className="aspect-[4/3] rounded-2xl bg-raised" />
      <div className="flex flex-col gap-4">
        <div className="h-9 w-3/4 rounded-lg bg-raised" />
        <div className="h-4 w-full rounded bg-raised" />
        <div className="h-4 w-2/3 rounded bg-raised" />
        <div className="mt-4 h-36 rounded-2xl bg-raised" />
      </div>
    </div>
  );
}

export default function PostDetail() {
  useV2Theme();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [requesting, setRequesting] = useState(false);

  const { data, isPending, error } = useQuery<PostDetailData>({
    queryKey: ["posts", id],
    // Encoded: it comes straight from the address bar.
    queryFn: () => apiFetch(`/posts/${encodeURIComponent(id!)}`),
    enabled: !!id,
  });
  // Once the post is actually on screen, not while it's still loading.
  useMarkPostNotificationsRead(data ? id : undefined);

  // A post opened from a shared link has no page behind it in the app, and
  // going back would leave Jyo altogether; the feed is the sensible parent.
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/feed"));

  const back = (
    <button
      type="button"
      onClick={goBack}
      className="mb-6 inline-flex cursor-pointer items-center gap-1.5 rounded-md text-sm font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Back
    </button>
  );

  if (isPending) {
    return (
      <div className="text-fg">
        {back}
        <DetailSkeleton />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-fg">
        {back}
        <EmptyState
          icon={<UtensilsCrossed />}
          title="We couldn't open this post"
          actions={<Button to="/feed">Back to the feed</Button>}
        >
          <p>{error?.message === "Post not found" ? "It may have been deleted, or the link is wrong." : error?.message}</p>
        </EmptyState>
      </div>
    );
  }

  const { post, isPoster, isApprovedPicker, pendingRequest } = data;
  const statusTag = STATUS_TAG[post.status];
  const spot = pickupSpotText(post.status, isPoster, isApprovedPicker);
  const food = foodSummary(post);
  const canShare = (post.status === "open" || post.status === "pending_approval") && !post.isDemo;
  const canReport = !isPoster && !post.isDemo;

  return (
    <div className="text-fg">
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
        {/* From md up the left half, Back and the photo, stays put while the
            details scroll past it, just below the floating navbar. */}
        <div className="md:sticky md:top-[calc(var(--header-h)+0.5rem)]">
          {back}
          <ImageViewer src={post.photoUrl} alt={post.title} placeholder={<UtensilsCrossed />} className="shadow-card" />
        </div>

        {/* md:mt-11 is Back's height and margin, so the details start level with the photo. */}
        <div className="flex flex-col gap-6 md:mt-11">
          <header>
            {(statusTag || post.isDemo) && (
              <div className="mb-3 flex gap-1.5">
                {statusTag && <span className={`${TAG} text-fg`}>{statusTag}</span>}
                {post.isDemo && <span className={`${TAG} text-leaf`}>Demo</span>}
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
              <h1 className="min-w-0 font-display text-3xl font-semibold leading-tight text-balance sm:text-4xl">{post.title}</h1>
              {/* Share, and a ⋮ menu with Report and Block, at the end of the
                  title row. Neither shows on a demo sample; you can't report
                  or block yourself. */}
              {(canShare || canReport) && (
                <div className="flex shrink-0 items-center gap-1">
                  {canShare && <ShareButton postId={post.id} title={post.title} />}
                  {canReport && (
                    <ReportBlockMenu
                      target={{ kind: "post", id: post.id }}
                      onBlocked={() => navigate("/feed", { replace: true })}
                    />
                  )}
                </div>
              )}
            </div>
            {post.description && (
              <p className="mt-3 leading-relaxed text-pretty whitespace-pre-line text-fg-muted">{post.description}</p>
            )}
          </header>

          <div className="flex flex-col gap-4">
            <Fact icon={<Clock />} label="Pickup time">
              <span className="tabular-nums">{formatPickupWindow(post.pickupWindowStart, post.pickupWindowEnd)}</span>
            </Fact>
            {food && (
              <Fact icon={<Utensils />} label="Food">
                <span className="inline-flex items-center gap-2">
                  {post.diet && <DietMark diet={post.diet} />}
                  {food}
                </span>
              </Fact>
            )}
            {post.cookedAt && (
              <Fact icon={<ChefHat />} label="Cooked">
                <span className="tabular-nums">
                  {formatDayTime(post.cookedAt)} ({formatAgo(post.cookedAt)})
                </span>
              </Fact>
            )}
            {post.bringContainer && (
              <Fact icon={<Package />} label="Container">
                Please bring your own
              </Fact>
            )}
            {spot && (
              <Fact icon={<MapPin />} label="Pickup spot">
                {spot}
              </Fact>
            )}
            {post.posterName && !isPoster && (
              <Fact icon={<UserRound />} label="Shared by">
                {post.posterName}
              </Fact>
            )}
          </div>

          {isPoster ? (
            <PosterPanel post={post} pendingRequest={pendingRequest} approvedPickup={data.approvedPickup} contact={data.contact} thanks={data.thanks} />
          ) : isApprovedPicker ? (
            <PickerPanel post={post} myRequest={data.myRequest} contact={data.contact} />
          ) : (
            <VisitorPanel post={post} myRequest={data.myRequest} onRequest={() => setRequesting(true)} />
          )}


          {isPoster && (post.status === "open" || post.status === "pending_approval") && !post.isDemo && (
            <NotificationPrompt reason="Get an alert the moment someone asks for this. You'll have 15 minutes to answer." />
          )}
          {!isPoster && data.myRequest && ["pending", "approved"].includes(data.myRequest.status) && !post.isDemo && (
            <NotificationPrompt reason="Get an alert as soon as they answer, so you can head over in time." />
          )}
        </div>
      </div>

      {requesting && (
        <RequestModal
          postId={post.id}
          onClose={() => setRequesting(false)}
          onSuccess={() => {
            setRequesting(false);
            queryClient.invalidateQueries({ queryKey: ["posts", post.id] });
          }}
        />
      )}
    </div>
  );
}
