import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, Flag } from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { applyServerFieldErrors, useZodForm } from "@/lib/forms";
import { reportSchema } from "@/lib/validation";
import { REPORT_REASONS, targetPath, type SafetyTarget } from "@/lib/safety";
import { cn } from "@/lib/utils";
import { Dialog } from "../ui/Dialog";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Button } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { Notice } from "../ui/Notice";
import { Radio } from "../ui/Radio";
import { TextAreaField } from "../ui/TextField";
import { Form } from "@/components/ui/Form";
import { EllipsisVertical } from "lucide-react";
import { PopupMenu } from "@/components/ui/PopupMenu";

const who = (target: SafetyTarget) => (target.kind === "post" ? "the person sharing this" : target.name);

function ReportDialog({ target, onClose, onBlocked }: { target: SafetyTarget; onClose: () => void; onBlocked: () => void }) {
  const queryClient = useQueryClient();
  const [alsoBlock, setAlsoBlock] = useState(false);
  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(reportSchema, { details: "" });
  const reasons = REPORT_REASONS.filter((r) => target.kind === "post" || !r.forPosts);

  const send = useMutation({
    mutationFn: async (values: { reason: string; details: string }) => {
      await apiFetch(`${targetPath(target)}/report`, { method: "POST", body: JSON.stringify(values) });
      if (alsoBlock) await apiFetch(`${targetPath(target)}/block`, { method: "POST" });
    },
    onSuccess: () => {
      if (alsoBlock) queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (err) => applyServerFieldErrors(err, setError, ["reason", "details"]),
  });

  if (send.isSuccess) {
    const close = () => (alsoBlock ? onBlocked() : onClose());
    return (
      <Dialog title="Report sent" onClose={close}>
        <Notice tone="success">
          Thanks for telling us. We'll look into it.{alsoBlock && " You've also blocked them."}
        </Notice>
        <Button size="lg" fullWidth className="mt-5" onClick={close}>
          Done
        </Button>
      </Dialog>
    );
  }

  const fieldLevel = Object.values(errors).some((e) => e?.type === "server");
  const error = !fieldLevel ? send.error?.message : undefined;

  return (
    <Dialog
      title={target.kind === "post" ? "Report this post" : `Report ${target.name}`}
      description="Only the Jyo team sees this. They aren't told who reported them."
      onClose={onClose}
    >
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <Form pending={send.isPending} onSubmit={handleSubmit((v) => send.mutate(v))} noValidate className="flex flex-col gap-5">
        <fieldset data-field aria-describedby={errors.reason ? "reason-error" : undefined}>
          <legend className="text-sm font-medium text-fg">What's wrong?</legend>
          <div className="mt-2 flex flex-col gap-2">
            {reasons.map((r) => (
              <label
                key={r.value}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-raised px-3.5 py-2.5 text-sm text-fg-muted ring-1 ring-inset ring-fg/[0.08] transition-colors",
                  "hover:text-fg has-[:checked]:bg-lifted has-[:checked]:text-fg has-[:checked]:ring-2 has-[:checked]:ring-leaf",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-leaf"
                )}
              >
                <Radio value={r.value} {...register("reason")} />
                {r.label}
              </label>
            ))}
          </div>
          {errors.reason && (
            <p id="reason-error" className="mt-1.5 text-[13px] leading-snug text-danger">
              {errors.reason.message}
            </p>
          )}
        </fieldset>

        <TextAreaField
          label="Anything else we should know?"
          labelAside={<span className="text-sm text-fg-subtle">Optional</span>}
          rows={3}
          error={errors.details?.message}
          {...register("details")}
        />

        <Checkbox
          checked={alsoBlock}
          onChange={(e) => setAlsoBlock(e.target.checked)}
          className="items-start"
          label={`Also block ${who(target)}`}
        />

        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose} disabled={send.isPending}>
            Cancel
          </Button>
          <Button loadingLabel="Sending…" type="submit" loading={send.isPending}>
            Send report
          </Button>
        </div>
      </Form>
    </Dialog>
  );
}

type Open = "report" | "block" | null;

// The report form and the block confirmation, shown for whichever is open.
function SafetyDialogs({
  target,
  open,
  onClose,
  onBlocked,
}: {
  target: SafetyTarget;
  open: Open;
  onClose: () => void;
  onBlocked: () => void;
}) {
  const queryClient = useQueryClient();
  const name = who(target);

  return (
    <>
      {open === "report" && <ReportDialog target={target} onClose={onClose} onBlocked={onBlocked} />}
      {open === "block" && (
        <ConfirmDialog
          title={target.kind === "post" ? "Block the person sharing this?" : `Block ${target.name}?`}
          description={`You and ${name} won't see each other's food, and neither of you can ask for the other's. Anything waiting or approved between you is called off. They won't be told. You can unblock them in your Profile.`}
          confirmLabel="Block"
          busyLabel="Blocking…"
          tone="danger"
          cancelLabel="Cancel"
          onConfirm={async () => {
            await apiFetch(`${targetPath(target)}/block`, { method: "POST" });
            queryClient.invalidateQueries({ queryKey: ["posts"] });
            queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
            onBlocked();
          }}
          onClose={onClose}
        />
      )}
    </>
  );
}

// Quiet Report and Block actions, kept apart from a page's main buttons.
export function ReportBlockActions({ target, onBlocked }: { target: SafetyTarget; onBlocked: () => void }) {
  const [open, setOpen] = useState<Open>(null);

  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="ghost" size="sm" onClick={() => setOpen("report")} iconLeft={<Flag className="size-3.5" aria-hidden="true" />}>
        Report
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setOpen("block")} iconLeft={<Ban className="size-3.5" aria-hidden="true" />}>
        Block
      </Button>
      <SafetyDialogs target={target} open={open} onClose={() => setOpen(null)} onBlocked={onBlocked} />
    </div>
  );
}

// The same two actions behind a ⋮ button, for a header where two more
// buttons would crowd the title. Block is red, as the more serious one.
export function ReportBlockMenu({ target, onBlocked }: { target: SafetyTarget; onBlocked: () => void }) {
  const [open, setOpen] = useState<Open>(null);

  return (
    <>
      <PopupMenu
        placement="below-end"
        items={[
          { label: "Report", icon: <Flag />, onSelect: () => setOpen("report") },
          { label: "Block", icon: <Ban />, onSelect: () => setOpen("block"), danger: true },
        ]}
        trigger={({ ref, open, toggle, menuId }) => (
          <button
            ref={ref}
            type="button"
            onClick={toggle}
            aria-label="More actions"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={menuId}
            className="grid size-10 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-fg/5 hover:text-fg aria-expanded:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
          >
            <EllipsisVertical className="size-5" aria-hidden="true" />
          </button>
        )}
      />
      <SafetyDialogs target={target} open={open} onClose={() => setOpen(null)} onBlocked={onBlocked} />
    </>
  );
}
