import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, FormProvider } from "react-hook-form";
import { Loader2, MapPin, MapPinOff, Send } from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { createPostSchema, MAX_PICKUP_DAYS_AHEAD } from "@/lib/validation";
import { applyServerFieldErrors, useZodForm } from "@/lib/forms";
import { toDateTimeInput } from "@/lib/format";
import { useImageUpload } from "@/lib/uploads";
import { randomUuid } from "@/lib/randomUuid";
import { useV2Theme } from "@/lib/theme";
import { getCurrentLocation, type Coords } from "@/lib/location/location";
import { isWithinTirupati } from "@/lib/location/geofence";
import { useAuth } from "@/context/AuthContext";
import OutOfRegionCard from "@/components/posts/OutOfRegionCard";
import { Button } from "@/components/ui/Button";
import { DateTimeField } from "@/components/ui/DateTimeField";
import { ImagePickerField } from "@/components/ui/ImagePickerField";
import { Notice } from "@/components/ui/Notice";
import { ContainerCheckbox, CookedAtField, DietField, ServesField, type FoodDetailsValues } from "@/components/posts/FoodDetails";
import { TextAreaField, TextField } from "@/components/ui/TextField";
import { Form } from "@/components/ui/Form";
import { SuccessTick } from "@/components/ui/SuccessTick";

type PostValues = FoodDetailsValues & {
  title: string;
  description: string;
  photo: File;
  pickupWindowStart: string;
  pickupWindowEnd: string;
};

const HOUR = 3_600_000;
const SLOT = 5 * 60_000;

// Pickup starts at the next 5-minute slot and runs two hours by default, so
// most people only nudge the times rather than pick both from scratch.
function defaultWindow() {
  const start = new Date(Math.ceil((Date.now() + 60_000) / SLOT) * SLOT);
  return { start: toDateTimeInput(start), end: toDateTimeInput(new Date(start.getTime() + 2 * HOUR)) };
}

export default function CreatePost() {
  useV2Theme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Fixed when the page opens, like the times' limits below.
  const [{ start, end, latest }] = useState(() => ({
    ...defaultWindow(),
    latest: toDateTimeInput(new Date(Date.now() + MAX_PICKUP_DAYS_AHEAD * 24 * HOUR)),
  }));

  const form = useZodForm(createPostSchema, {
    title: "",
    description: "",
    pickupWindowStart: start,
    pickupWindowEnd: end,
    cookedAt: toDateTimeInput(new Date()),
    bringContainer: false,
  });
  const { register, control, handleSubmit, setValue, watch, setError, formState: { errors } } = form;
  const pickupStart = watch("pickupWindowStart");

  // The pickup spot is wherever the poster is now.
  const [coords, setCoords] = useState<Coords | null>(null);
  // One per visit to this form: if a submit's answer is lost and it's sent
  // again, the API recognises it and returns the post it already made.
  const [clientKey] = useState(randomUuid);
  const uploadPhoto = useImageUpload("food-photos");
  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState("");
  const fetchLocation = useCallback(() => {
    getCurrentLocation()
      .then(setCoords)
      .catch((err: unknown) => setLocationError(err instanceof Error ? err.message : "We couldn't get your location."))
      .finally(() => setLocating(false));
  }, []);
  useEffect(fetchLocation, [fetchLocation]);
  const locate = () => {
    setLocating(true);
    setLocationError("");
    fetchLocation();
  };

  // Once it's posted, a tick draws itself and then the page moves on to My
  // posts. Posting is occasional, so a moment of celebration is affordable
  // [01 §7]; it's short, and with reduced motion the tick is just there.
  const [posted, setPosted] = useState(false);
  useEffect(() => {
    if (!posted) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => navigate("/my-posts"), reduced ? 900 : 1800);
    return () => clearTimeout(timer);
  }, [posted, navigate]);

  const create = useMutation<unknown, Error, PostValues>({
    mutationFn: async (values) => {
      const photoUrl = await uploadPhoto(values.photo);
      return apiFetch("/posts", {
        method: "POST",
        body: JSON.stringify({
          title: values.title,
          description: values.description,
          photoUrl,
          pickupLat: coords!.lat,
          pickupLng: coords!.lng,
          pickupWindowStart: new Date(values.pickupWindowStart).toISOString(),
          pickupWindowEnd: new Date(values.pickupWindowEnd).toISOString(),
          diet: values.diet,
          servings: values.servings,
          cookedAt: new Date(values.cookedAt).toISOString(),
          bringContainer: values.bringContainer,
          clientKey,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      setPosted(true);
    },
    onError: (err) => {
      applyServerFieldErrors(err, setError, ["title", "description", "pickupWindowEnd", "diet", "servings", "cookedAt"]);
    },
  });

  // Field-level server errors show under their fields; anything else here
  // (e.g. "outside the service area").
  const fieldLevel = Object.values(errors).some((e) => e?.type === "server");
  const error = !fieldLevel ? create.error?.message ?? "" : "";

  const onSubmit = handleSubmit((values) => coords && create.mutate(values));
  const now = toDateTimeInput(new Date());

  if (posted) {
    return (
      <div role="status" className="grid min-h-[60dvh] place-items-center text-center text-fg">
        <div className="flex flex-col items-center gap-5">
          <SuccessTick />
          <div className="motion-safe:animate-enter" style={{ animationDelay: "650ms" }}>
            <h1 className="font-display text-2xl font-semibold">Your food is posted</h1>
            <p className="mt-1.5 text-fg-muted">People nearby can ask for it now.</p>
          </div>
        </div>
      </div>
    );
  }

  // Checked as soon as the location is known, not after the form is filled in
  // and the API refuses it. The API still enforces it either way.
  if (coords && !user?.isDemo && !isWithinTirupati(coords.lat, coords.lng)) {
    return (
      <div className="fill-screen text-fg">
        <h1 className="sr-only">Post food</h1>
        <OutOfRegionCard />
      </div>
    );
  }

  return (
    <div className="text-fg">
      <h1 className="sr-only">Post food</h1>

      {error && <Notice tone="error" className="mb-6">{error}</Notice>}

      <FormProvider {...form}>
      <Form pending={create.isPending} onSubmit={onSubmit} noValidate className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <ImagePickerField
          label="Photo"
          hint="A clear photo helps people decide."
          error={errors.photo?.message}
          onChange={(file) => setValue("photo", file ?? (undefined as unknown as File), { shouldValidate: true })}
        />

        <div className="flex flex-col gap-5">
          <TextField label="What are you sharing?" placeholder="e.g. Rice and dal for 2" error={errors.title?.message} {...register("title")} />

          <TextAreaField
            label="Description"
            labelAside={<span className="text-sm text-fg-subtle">Optional</span>}
            placeholder="Anything to know: spicy, contains nuts, how it's packed…"
            rows={4}
            error={errors.description?.message}
            {...register("description")}
          />

          {/* Nothing in the past, nothing more than a week out, and the end
              no earlier than the start. */}
          {/* One grid, so each width can arrange the same fields in its own rows:
              phones: diet / serves + cooked / start / end; tablets and wide
              desktops: diet + serves / cooked + start + end. Between 1024 and
              1279px the photo column leaves too little room for three dates
              side by side, so cooked gets its own row there. */}
          <div className="grid grid-cols-12 gap-x-3 gap-y-5 sm:gap-x-5">
            <div className="col-span-12 md:col-span-9">
              <DietField />
            </div>
            <div className="col-span-4 md:col-span-3">
              <ServesField />
            </div>
            <div className="col-span-8 md:col-span-4 lg:col-span-12 xl:col-span-4">
              <CookedAtField />
            </div>
            <div className="col-span-12 md:col-span-4 lg:col-span-6 xl:col-span-4">
              <Controller
                control={control}
                name="pickupWindowStart"
                render={({ field }) => (
                  <DateTimeField
                    label="Pickup starts"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    min={now}
                    max={latest}
                    error={errors.pickupWindowStart?.message}
                  />
                )}
              />
            </div>
            <div className="col-span-12 md:col-span-4 lg:col-span-6 xl:col-span-4">
              <Controller
                control={control}
                name="pickupWindowEnd"
                render={({ field }) => (
                  <DateTimeField
                    label="Pickup ends"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    min={pickupStart > now ? pickupStart : now}
                    max={latest}
                    error={errors.pickupWindowEnd?.message}
                  />
                )}
              />
            </div>
          </div>

          <ContainerCheckbox />

          {/* Where it's picked up from, and who gets to see that. */}
          {locating ? (
            <Notice>
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Finding your location for the pickup spot…
              </span>
            </Notice>
          ) : coords ? (
            <div className="flex gap-3 rounded-xl bg-raised px-4 py-3.5 text-sm leading-relaxed text-fg-muted ring-1 ring-inset ring-fg/[0.06]">
              <MapPin className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden="true" />
              <p>
                <span className="font-medium text-fg">Pickup spot: where you are now.</span> Only the person you approve
                sees it.
              </p>
            </div>
          ) : (
            <Notice
              tone="error"
              action={
                <Button size="sm" variant="secondary" onClick={locate} iconLeft={<MapPinOff className="size-4" aria-hidden="true" />}>
                  Try again
                </Button>
              }
            >
              {locationError} Your location is the pickup spot, so it's needed to post.
            </Notice>
          )}

          <Button
            loadingLabel="Posting…"
            type="submit"
            size="lg"
            fullWidth
            loading={create.isPending}
            disabled={!coords}
            iconLeft={<Send className="size-4" aria-hidden="true" />}
            className="mt-1"
          >
            Post food
          </Button>
        </div>
      </Form>
      </FormProvider>
    </div>
  );
}
