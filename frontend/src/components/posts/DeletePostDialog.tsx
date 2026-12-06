import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api/api";
import { Dialog, DialogClose } from "../ui/Dialog";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";

interface DeletePostDialogProps {
  // One post, or several picked at once.
  postIds: string[];
  onClose: () => void;
  // After everything was deleted, e.g. leaving the post's own page.
  onDeleted?: () => void;
  description?: string;
}

// Confirms deleting your posts. Each goes through the normal delete endpoint,
// so the API's rules apply to every one (open or ended only, never once a
// request is pending or approved). If some fail, the rest still go, and the
// dialog stays open to say which part didn't.
export function DeletePostDialog({ postIds, onClose, onDeleted, description }: DeletePostDialogProps) {
  const queryClient = useQueryClient();
  const many = postIds.length > 1;

  const remove = useMutation({
    mutationFn: async () => {
      const results = await Promise.allSettled(
        postIds.map((id) =>
          apiFetch(`/posts/${id}`, { method: "DELETE" }).then(
            () => id,
            // Already gone (deleted in another tab, or a retry): that's done.
            (err) => {
              if (err instanceof ApiError && err.status === 404) return id;
              throw err;
            }
          )
        )
      );
      const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
      for (const r of results) if (r.status === "fulfilled") queryClient.removeQueries({ queryKey: ["posts", r.value] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });

      if (failed.length > 0) {
        const reason = failed[0].reason instanceof Error ? failed[0].reason.message : "Something went wrong.";
        throw new Error(many ? `${failed.length} of ${postIds.length} couldn't be deleted. ${reason}` : reason);
      }
    },
    onSuccess: () => {
      onClose();
      onDeleted?.();
    },
  });

  const label = many ? `Delete ${postIds.length}` : "Delete";

  return (
    <Dialog
      title={many ? `Delete ${postIds.length} posts?` : "Delete this post?"}
      description={description ?? (many ? "They're removed for good. This can't be undone." : "It comes off the feed straight away. This can't be undone.")}
      onClose={onClose}
    >
      {remove.error && <Notice tone="error" className="mb-4">{remove.error.message}</Notice>}
      <div className="grid grid-cols-2 gap-3">
        <DialogClose variant="outline" disabled={remove.isPending}>
          Keep {many ? "them" : "it"}
        </DialogClose>
        <Button
          loadingLabel="Deleting…"
          variant="dangerSolid"
          onClick={() => remove.mutate()}
          loading={remove.isPending}
          iconLeft={<Trash2 className="size-4" aria-hidden="true" />}
        >
          {label}
        </Button>
      </div>
    </Dialog>
  );
}
