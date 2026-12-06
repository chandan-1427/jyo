import { useEffect, useEffectEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Send } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api/api";
import { useImageUpload } from "@/lib/uploads";
import { getCurrentLocation } from "@/lib/location/location";
import { requestSchema } from "@/lib/validation";
import { applyServerFieldErrors, useZodForm } from "@/lib/forms";
import { Dialog } from "../ui/Dialog";
import { TextField } from "../ui/TextField";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { PhotoField } from "../ui/PhotoField";
import { PhoneShareField } from "./PhoneShare";
import { Form } from "@/components/ui/Form";
import { SuccessTick } from "@/components/ui/SuccessTick";

type Props = {
  postId: string;
  onClose: () => void;
  onSuccess: () => void;
};

const ETA_ID = "request-eta";
const ETA_QUESTION = "How soon could you reach a spot in Tirupati?";

type RequestValues = { pickerName: string; etaMinutes: number; selfie: File };

export default function RequestModal({ postId, onClose, onSuccess }: Props) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [sharePhone, setSharePhone] = useState(false);
  // Once the request is in, the dialog turns into a tick drawing itself, then
  // closes by itself. Closing it sooner (backdrop, ✕, Escape) is fine: the
  // request is already sent, so that counts as done.
  const [sent, setSent] = useState(false);
  // The parent passes a new function each render; the timer shouldn't restart
  // because of that.
  const finish = useEffectEvent(onSuccess);
  useEffect(() => {
    if (!sent) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(finish, reduced ? 900 : 1800);
    return () => clearTimeout(timer);
  }, [sent]);

  const { register, handleSubmit, setValue, setError, formState: { errors } } = useZodForm(requestSchema, {
    pickerName: user?.name ?? "",
  });
  const uploadSelfie = useImageUpload("selfies");
  const requestMutation = useMutation({
    mutationFn: async ({ pickerName, etaMinutes, selfie }: RequestValues) => {
      const coords = await getCurrentLocation();
      const selfieUrl = await uploadSelfie(selfie);

      return apiFetch("/requests", {
        method: "POST",
        body: JSON.stringify({ postId, pickerName, selfieUrl, etaMinutes, lat: coords.lat, lng: coords.lng, sharePhone }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests", "mine"] });
      setSent(true);
    },
    onError: (err) => {
      applyServerFieldErrors(err, setError, ["pickerName", "etaMinutes"]);
    },
  });

  const loading = requestMutation.isPending;
  // Field-level server errors show under their fields; anything else here.
  const fieldLevel = Object.values(errors).some((e) => e?.type === "server");
  const error = !fieldLevel ? requestMutation.error?.message ?? "" : "";

  const onSubmit = handleSubmit((values) => requestMutation.mutate(values));

  if (sent) {
    return (
      <Dialog title="Request sent" onClose={onSuccess}>
        <div role="status" className="flex flex-col items-center gap-5 pt-2 pb-4 text-center">
          <SuccessTick />
          <p className="max-w-64 leading-relaxed text-fg-muted motion-safe:animate-enter" style={{ animationDelay: "650ms" }}>
            They have 15 minutes to answer. We'll let you know.
          </p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Request pickup" size="lg" onClose={onClose}>
      {error && <Notice tone="error" className="mb-5">{error}</Notice>}

      {/* From sm up, two columns: the selfie on the left, your name and how
          soon you could be there on the right, with the phone choice and the
          button across the bottom. Phones keep one column, selfie first. */}
      <Form pending={loading} onSubmit={onSubmit} noValidate className="grid items-start gap-5 sm:grid-cols-2 sm:gap-x-6">
        {/* Opens the front camera on phones. */}
        <PhotoField
          emptyText="Take a selfie"
          chosenText="Retake selfie"
          icon={<Camera aria-hidden="true" />}
          capture="user"
          stacked
          error={errors.selfie?.message}
          onSelect={(file) => setValue("selfie", file, { shouldValidate: true })}
        />

        <div className="flex flex-col gap-5">
          <TextField
            label="Your name"
            autoComplete="name"
            error={errors.pickerName?.message}
            {...register("pickerName")}
          />

          {/* The question gets a row of its own; under it, the field and its
              unit and limit in two columns. The label above is the field's
              label (htmlFor), and the unit is read with the field. */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ETA_ID} className="text-sm font-medium text-fg">
              {ETA_QUESTION}
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <TextField
                id={ETA_ID}
                label={ETA_QUESTION}
                hideLabel
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                placeholder="15"
                aria-describedby="eta-unit"
                error={errors.etaMinutes?.message}
                {...register("etaMinutes", { valueAsNumber: true })}
              />
              <span id="eta-unit" className="flex h-11 items-center text-sm text-fg-subtle">
                In minutes, up to 180
              </span>
            </div>
          </div>
        </div>

        <div className="sm:col-span-2">
          <PhoneShareField
            checked={sharePhone}
            onChange={setSharePhone}
            label="Share my phone number with them if they approve"
          />
        </div>

        <Button
          loadingLabel="Sending…"
          type="submit"
          size="lg"
          fullWidth
          loading={loading}
          iconLeft={<Send className="size-4" aria-hidden="true" />}
          className="mt-1 sm:col-span-2"
        >
          Send request
        </Button>
      </Form>
    </Dialog>
  );
}
