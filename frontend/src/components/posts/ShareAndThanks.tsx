import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HandHeart, Share2 } from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { applyServerFieldErrors, useZodForm } from "@/lib/forms";
import { thanksSchema } from "@/lib/validation";
import { Button } from "../ui/Button";
import { Dialog, DialogClose } from "../ui/Dialog";
import { useDialogClose } from "../ui/dialogClose";
import { Notice } from "../ui/Notice";
import { TextAreaField } from "../ui/TextField";
import { Form } from "@/components/ui/Form";
import { ThanksBurst } from "@/components/ui/ThanksBurst";

// A link that previews the food in WhatsApp and elsewhere (photo, title,
// food details, pickup time; never where it is or who shared it). Phones
// offer their own share sheet, which lists WhatsApp; elsewhere it opens
// WhatsApp directly.
export function ShareButton({ postId, title }: { postId: string; title: string }) {
  const share = async () => {
    const url = `${window.location.origin}/p/${postId}`;
    const text = `${title}, free to pick up on Jyo`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // Closing the share sheet without choosing an app isn't an error.
      }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}`, "_blank", "noopener,noreferrer");
  };

  return (
    // Just the icon, the same size and look as the ⋮ button beside it.
    <button
      type="button"
      onClick={share}
      aria-label="Share this post"
      className="grid size-10 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-fg/5 hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
    >
      <Share2 className="size-5" aria-hidden="true" />
    </button>
  );
}

// Shown in place of the form once the note is sent. Closes itself after a
// moment, through the dialog's own exit; the button is there for anyone who
// would rather not wait.
function ThanksSent({ wrote }: { wrote: boolean }) {
  const close = useDialogClose();
  useEffect(() => {
    const timer = window.setTimeout(close, 3200);
    return () => window.clearTimeout(timer);
  }, [close]);
  return (
    <div role="status" className="flex flex-col items-center gap-4 pt-2 pb-2 text-center">
      <ThanksBurst />
      <p className="max-w-64 leading-relaxed text-fg-muted motion-safe:animate-enter" style={{ animationDelay: "600ms" }}>
        {wrote ? "Your thanks are on their way. They'll love hearing it." : "They'll be told the food reached you."}
      </p>
      <DialogClose variant="outline" fullWidth>
        Done
      </DialogClose>
    </div>
  );
}

// The picker confirming they collected the food, with an optional note for
// the person who shared it.
export function PickedUpButton({
  requestId,
  postId,
  label,
}: {
  requestId: string;
  postId: string;
  label: string;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<{ wrote: boolean } | null>(null);
  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(thanksSchema, { note: "" });
  const send = useMutation({
    mutationFn: (values: { note: string }) =>
      apiFetch(`/requests/${requestId}/collected`, { method: "POST", body: JSON.stringify(values) }),
    // The page behind refreshes only once the dialog has gone: the button
    // that opened it disappears when the post completes, taking the dialog
    // (and the animation) with it.
    onSuccess: (_data, values) => setSent({ wrote: values.note.trim().length > 0 }),
    onError: (err) => applyServerFieldErrors(err, setError, ["note"]),
  });

  const finish = () => {
    setOpen(false);
    if (!sent) return;
    setSent(null);
    queryClient.invalidateQueries({ queryKey: ["posts", postId] });
    queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
  };

  const fieldLevel = Object.values(errors).some((e) => e?.type === "server");

  return (
    <>
      <Button size="lg" fullWidth onClick={() => setOpen(true)} iconLeft={<HandHeart className="size-4" aria-hidden="true" />}>
        {label}
      </Button>
      {open && (
        <Dialog
          title={sent ? "Thanks sent" : "Picked it up?"}
          description={sent ? undefined : "They'll be told the food reached you. A few words of thanks mean a lot to someone who shared."}
          onClose={finish}
        >
          {sent ? (
            <ThanksSent wrote={sent.wrote} />
          ) : (
            <>
          {send.error && !fieldLevel && <Notice tone="error" className="mb-4">{send.error.message}</Notice>}
          <Form pending={send.isPending} onSubmit={handleSubmit((v) => send.mutate(v))} noValidate className="flex flex-col gap-5">
            <TextAreaField
              label="Say thanks"
              labelAside={<span className="text-sm text-fg-subtle">Optional</span>}
              placeholder="Thank you, it was delicious!"
              rows={3}
              error={errors.note?.message}
              {...register("note")}
            />
            <div className="grid grid-cols-2 gap-3">
              <DialogClose variant="outline" disabled={send.isPending}>
                Cancel
              </DialogClose>
              <Button loadingLabel="Sending…" type="submit" loading={send.isPending}>
                Send
              </Button>
            </div>
          </Form>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
