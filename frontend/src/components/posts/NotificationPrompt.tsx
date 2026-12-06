import { useState, type ReactNode } from "react";
import { BellRing, X } from "lucide-react";
import { usePush } from "@/lib/usePush";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { Reveal } from "../ui/Reveal";

const DISMISSED_KEY = "jyo:notification-prompt-dismissed";

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

// Offered at the moment it matters (just after posting or asking), never on
// page load: people say yes far more often when they can see why.
//
// It slides in and out like the settings panel (Reveal). Turning notifications
// on makes it go, and a card that's leaving must still say what it said, so
// `shown` holds the state it was last offered in.
export function NotificationPrompt({ reason }: { reason: string }) {
  const { state, available, enable } = usePush();
  const [dismissed, setDismissed] = useState(wasDismissed);
  const visible = available && !dismissed && state !== null && state !== "on" && state !== "unsupported";
  const [shown, setShown] = useState(state);
  if (visible && state !== shown) setShown(state);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Private browsing: it just shows again next time.
    }
  };

  const body =
    shown === "needs-install" ? (
      <p className="text-sm leading-relaxed text-fg-muted">
        {reason} On iPhone, add Jyo to your Home Screen first: tap Share, then Add to Home Screen, and open Jyo from
        there.
      </p>
    ) : shown === "blocked" ? (
      <p className="text-sm leading-relaxed text-fg-muted">
        Notifications are blocked for Jyo in this browser. To get them, allow notifications in the site settings next to
        the address bar.
      </p>
    ) : (
      <>
        <p className="text-sm leading-relaxed text-fg-muted">{reason}</p>
        {enable.error && <Notice tone="error">{enable.error.message}</Notice>}
        <Button
          loadingLabel="Turning on…"
          onClick={() => enable.mutate()}
          loading={enable.isPending}
          iconLeft={<BellRing className="size-4" aria-hidden="true" />}
        >
          Turn on notifications
        </Button>
      </>
    );

  return (
    // The page's column has a 24px gap; -mt-6 and pt-6 stand in for it, so it
    // opens and closes with the card.
    <Reveal show={visible} gap="pt-6" className="-mt-6">
    <section className="relative flex flex-col gap-3 rounded-2xl bg-raised p-5 pr-12 ring-1 ring-inset ring-fg/[0.06]">
      <h2 className="font-display text-lg font-semibold">Get notified on this phone</h2>
      {body}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Not now"
        className="absolute top-3 right-3 grid size-9 cursor-pointer place-items-center rounded-lg text-fg-subtle transition-colors hover:bg-fg/5 hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </section>
    </Reveal>
  );
}

// The same choice, kept in settings, to turn it on or off at any time. It
// hands back the control and any note separately, so the caller can put the
// control in a title row and the note (why it can't be turned on, or what
// went wrong) under it. When it can be turned on or off there's nothing to
// explain: the title says what it is.
export function NotificationSetting({
  children,
}: {
  children: (parts: { action: ReactNode; note: ReactNode }) => ReactNode;
}) {
  const { state, available, enable, disable } = usePush();

  const note = (text: string) => ({ action: null, note: <p className="text-sm leading-relaxed text-fg-muted">{text}</p> });

  if (!available || state === null) return children(note("Notifications aren't available right now."));
  if (state === "unsupported") return children(note("This browser can't show notifications from Jyo."));
  if (state === "needs-install") {
    return children(
      note("On iPhone, add Jyo to your Home Screen (tap Share, then Add to Home Screen) and open it from there to turn notifications on.")
    );
  }
  if (state === "blocked") {
    return children(
      note("Blocked in this browser. Allow notifications for Jyo in the site settings next to the address bar.")
    );
  }

  const error = enable.error ?? disable.error;
  return children({
    action:
      state === "on" ? (
        <Button variant="outline" className="min-w-28" onClick={() => disable.mutate()} loading={disable.isPending}>
          Turn off
        </Button>
      ) : (
        <Button className="min-w-28" onClick={() => enable.mutate()} loading={enable.isPending}>
          Turn on
        </Button>
      ),
    note: error ? <Notice tone="error">{error.message}</Notice> : null,
  });
}
