import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Camera,
  Check,
  FileText,
  Loader2,
  Pencil,
  MapPin,
  Phone,
  Save,
  Settings,
  Shapes,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api/api";
import { authMeKey, fetchAuthMe } from "@/lib/api/queries/auth";
import { uploadAvatar, removeAvatar, chooseAvatar } from "@/lib/uploads";
import { profileSchema } from "@/lib/validation";
import { applyServerFieldErrors, useZodForm } from "@/lib/forms";
import { useV2Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { slideClasses } from "@/lib/motion";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { TextAreaField, TextField } from "@/components/ui/TextField";
import { Form } from "@/components/ui/Form";
import { DeleteAccountDialog } from "@/components/auth/DeleteAccountDialog";
import { BannerPattern } from "@/components/profile/BannerPattern";
import { BlockedPeople } from "@/components/profile/BlockedPeople";
import { DemoModeCard } from "@/components/profile/DemoModeCard";
import { InstallCard } from "@/components/profile/InstallCard";
import { PopupMenu } from "@/components/ui/PopupMenu";
import { PhotoPositionDialog } from "@/components/profile/PhotoPositionDialog";
import { SettingsPanel } from "@/components/profile/SettingsPanel";
import { AvatarPicker } from "@/components/profile/AvatarPicker";
import { resolvePreset } from "@/lib/avatarPresets";

const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5MB — matches the backend's hard limit
const DETAILS_FORM_ID = "profile-details";

type ProfileValues = { name: string; phone: string; locationText: string; description: string };

function toFormValues(user: {
  name?: string | null;
  phone?: string | null;
  locationText?: string | null;
  description?: string | null;
}): ProfileValues {
  return {
    name: user.name ?? "",
    phone: user.phone ?? "",
    locationText: user.locationText ?? "",
    description: user.description ?? "",
  };
}

const Optional = () => <span className="text-sm text-fg-subtle">Optional</span>;

// A headline number with its label, set straight on the banner: no tile and
// no icon, so the banner stays one surface. Plain text colours on purpose: the
// number is the point, and colour would suggest a status it doesn't have. The
// label comes first in the markup (a description list reads term then value)
// and is shown under the number.
function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="text-[15px] font-medium leading-snug text-fg">{label}</dt>
      <dd className="font-display text-xl font-semibold leading-tight tabular-nums text-fg sm:text-2xl">{value ?? "–"}</dd>
    </div>
  );
}

// Only what worked out: food that was collected, and the meals in it. Posts
// nobody collected and requests that went nowhere would make a quiet month
// look like a failure. Rendered twice, under the name on phones and at the end
// of the row from sm up; only one is ever displayed, and a hidden one is left
// out of the accessibility tree too.
function ActivityStats({
  stats,
  className,
}: {
  stats: { pickedUp?: number; mealsShared?: number } | undefined;
  className?: string;
}) {
  return (
    <dl className={cn("grid grid-cols-2 gap-x-6 sm:gap-x-10", className)}>
      <Stat label="Picked up" value={stats?.pickedUp} />
      <Stat label="Shared" value={stats?.mealsShared} />
    </dl>
  );
}

// One saved detail, shown as text rather than an input: most visits are to
// check details, not change them.
function Detail({
  icon,
  label,
  value,
  className,
}: {
  icon: ReactNode;
  label: string;
  value?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-3", className)}>
      <span className="mt-0.5 text-fg-subtle [&>svg]:size-[18px]" aria-hidden="true">{icon}</span>
      <div className="min-w-0">
        <dt className="text-sm text-fg-subtle">{label}</dt>
        <dd className={cn("mt-0.5 whitespace-pre-line break-words", value ? "text-fg" : "text-fg-subtle")}>
          {value || "Not added"}
        </dd>
      </div>
    </div>
  );
}
export default function Profile() {
  useV2Theme();
  const queryClient = useQueryClient();
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data: profile, isLoading: loading } = useQuery({
    queryKey: authMeKey,
    queryFn: fetchAuthMe,
  });

  // Activity counts, counted on the server: My posts and My requests only
  // load a page at a time, so they can't be counted from those lists.
  // Refetched each time the profile opens.
  const { data: stats } = useQuery<{ stats: { shared: number; pickedUp: number; mealsShared: number; requested: number } }>({
    queryKey: ["users", "me", "stats"],
    queryFn: () => apiFetch("/users/me/stats"),
  });

  // ─── Details form ─────────────────────────────────────────────────────────
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isDirty },
  } = useZodForm(profileSchema, { name: "", phone: "", locationText: "", description: "" });
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  // Details show as text until Edit is pressed. Editing always starts from
  // the saved values; reset() also makes them the "clean" values isDirty
  // compares against.
  const startEditing = () => {
    if (profile) reset(toFormValues(profile));
    setSaved(false);
    setEditing(true);
  };

  // Put the cursor in the first field, except on touch screens, where it
  // would pop the keyboard up over the form.
  useEffect(() => {
    if (editing && window.matchMedia("(pointer: fine)").matches) setFocus("name");
  }, [editing, setFocus]);

  const saveMutation = useMutation({
    mutationFn: (formData: ProfileValues) =>
      apiFetch("/users/me", { method: "PATCH", body: JSON.stringify(formData) }),
    onSuccess: (data) => {
      queryClient.setQueryData(authMeKey, data.user);
      reset(toFormValues(data.user));
      setEditing(false);
      setSaved(true);
    },
    onError: (err) => {
      applyServerFieldErrors(err, setError, ["name", "phone", "locationText", "description"]);
    },
  });

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 3000);
    return () => clearTimeout(timer);
  }, [saved]);

  const onSubmit = handleSubmit((values) => {
    setSaved(false);
    saveMutation.mutate(values);
  });

  // Cancel drops any changes and errors and goes back to the saved details.
  const cancelEdits = () => {
    if (profile) reset(toFormValues(profile));
    saveMutation.reset();
    setEditing(false);
  };

  const saving = saveMutation.isPending;
  // Field-level server errors show under their fields; anything else above the form.
  const fieldLevel = Object.values(errors).some((e) => e?.type === "server");
  const saveError = !fieldLevel ? saveMutation.error?.message || "" : "";

  // ─── Photo ────────────────────────────────────────────────────────────────
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState("");

  const avatarUploadMutation = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: (user) => queryClient.setQueryData(authMeKey, user),
    onError: (err: Error) => setAvatarError(err.message),
  });

  const avatarChooseMutation = useMutation({
    mutationFn: chooseAvatar,
    onSuccess: (user) => queryClient.setQueryData(authMeKey, user),
    onError: (err: Error) => setAvatarError(err.message),
  });

  const avatarRemoveMutation = useMutation({
    mutationFn: removeAvatar,
    onSuccess: (user) => queryClient.setQueryData(authMeKey, user),
    onError: (err: Error) => setAvatarError(err.message),
  });

  // A chosen photo waits here while its position is picked; only the cropped
  // square is uploaded.
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);

  const [choosingAvatar, setChoosingAvatar] = useState(false);
  const avatarBusy = avatarUploadMutation.isPending || avatarRemoveMutation.isPending || avatarChooseMutation.isPending;

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file after an error
    if (!file) return;

    setAvatarError("");

    // Quick client-side checks for immediate feedback — the backend re-validates
    // both (real size limit, and actual file type via magic bytes, not this
    // client-supplied MIME type) since this check alone can't be trusted.
    if (!file.type.startsWith("image/")) {
      setAvatarError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setAvatarError("This photo is too big. Choose one under 5 MB.");
      return;
    }

    setPendingPhoto(file);
  };

  const pickPhoto = () => avatarInputRef.current?.click();

  // Tapping the picture opens a small menu: upload a photo, choose one of our
  // default avatars, or go back to the automatic one (PopupMenu).
  const hasCustomAvatar = !!profile?.avatarUrl || !!profile?.avatarPreset;

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-fg-subtle">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        <p className="text-sm">Loading your profile…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-screen-2xl text-fg">
      {/* Who you are, on a banner: a soft green wash deepening to the right,
          the pattern over it, and the content above both. Your name is the
          page title; "Profile" would only repeat the navbar. */}
      {/* Not overflow-hidden itself, so the photo menu can extend past the
          banner; only the pattern layer is clipped to the rounded corners. */}
      <header className="relative isolate z-10 rounded-2xl bg-[linear-gradient(100deg_in_oklab,var(--color-raised)_40%,var(--banner-end))] p-6 ring-1 ring-inset ring-fg/[0.06] sm:p-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <BannerPattern />
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Settings"
          className="group/gear absolute top-1.5 right-1.5 z-10 grid size-10 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-lifted hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf sm:top-5 sm:right-5 sm:size-9"
        >
          {/* Pressing shrinks the icon at once, like the bell in the top bar. */}
          <span className="flex transition-[scale] duration-150 ease-out group-active/gear:scale-90 motion-reduce:transition-none">
            <Settings className="size-5" aria-hidden="true" />
          </span>
        </button>
        <div className="relative flex items-center gap-5 pr-10 sm:gap-8 sm:pr-12">
          <PopupMenu
            className="w-fit shrink-0"
            panelClassName="-bottom-5"
            items={[
              { label: "Upload a photo", icon: <Camera />, onSelect: pickPhoto },
              { label: "Choose an avatar", icon: <Shapes />, onSelect: () => setChoosingAvatar(true) },
              ...(hasCustomAvatar
                ? [{ label: "Remove", icon: <Trash2 />, onSelect: () => avatarRemoveMutation.mutate(), danger: true }]
                : []),
            ]}
            trigger={({ ref, open, toggle }) => (
              <button
                ref={ref}
                type="button"
                onClick={toggle}
                disabled={avatarBusy}
                aria-label="Picture options"
                aria-haspopup="menu"
                aria-expanded={open}
                className="relative block cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf disabled:cursor-default"
              >
                <Avatar
                  seed={profile?.id}
                  preset={profile?.avatarPreset}
                  src={profile?.avatarUrl}
                  className="size-20 ring-1 ring-fg/10 sm:size-36"
                />
                {/* Always visible, so phones (no hover) can see the photo is changeable. */}
                <span className="absolute -right-0.5 -bottom-0.5 grid size-8 place-items-center rounded-full bg-lifted text-fg ring-2 ring-raised sm:right-0.5 sm:bottom-0.5 sm:size-10 sm:ring-[3px]">
                  {avatarBusy ? (
                    <Loader2 className="size-4 animate-spin sm:size-[18px]" aria-hidden="true" />
                  ) : (
                    <Camera className="size-4 sm:size-[18px]" aria-hidden="true" />
                  )}
                </span>
              </button>
            )}
          />

          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold sm:text-4xl">{profile?.name}</h1>
            <ActivityStats stats={stats?.stats} className="mt-3 sm:hidden" />
          </div>
          <ActivityStats stats={stats?.stats} className="ml-auto hidden shrink-0 sm:grid" />

          <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarSelect} className="hidden" />
          {/* The photo only shows a spinner while it works; say it in words too. */}
          <span role="status" className="sr-only">
            {avatarUploadMutation.isPending ? "Uploading photo" : avatarRemoveMutation.isPending ? "Removing photo" : ""}
          </span>
        </div>
      </header>
      {avatarError && <Notice tone="error" className="mt-5 max-w-xl">{avatarError}</Notice>}

      {/* Phones: one column in source order, Demo mode first. Desktop:
          Personal information is pinned to the left column across two
          rows, and the smaller cards sit at their own height on the
          right, stacked from the top, rather than stretching to match. */}
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <div className="grid gap-6 lg:col-start-2 lg:row-start-1 lg:self-start">
          <DemoModeCard isDemo={profile?.isDemo} />
          <InstallCard />
        </div>

        <Card
          title="Personal information"
          className="lg:col-start-1 lg:row-span-2 lg:row-start-1"
          action={
            !editing ? (
              <div className="relative">
                {/* "Saved" appears beside the button that led to it, sliding
                    in from the button's side over 300ms and leaving over 500ms,
                    like the settings panel. It's out of the flow, so the row
                    doesn't change width as it comes and goes. The words for
                    screen readers are in the live region, which changes text
                    (a hidden element coming into view isn't announced). */}
                <p role="status" className="sr-only">
                  {saved ? "Saved" : ""}
                </p>
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-y-0 right-full mr-3 flex items-center gap-1.5 text-sm font-medium whitespace-nowrap text-leaf",
                    slideClasses(saved, "right")
                  )}
                >
                  <Check className="size-4" />
                  Saved
                </span>
                <Button
                  variant="outline"
                  onClick={startEditing}
                  iconLeft={<Pencil className="size-4" aria-hidden="true" />}
                >
                  Edit
                </Button>
              </div>
            ) : (
              // Cancel and Save take Edit's place, so the way out and the way
              // through are where the way in was. Phones have room only for a
              // cancel (✕) here; their Save is at the bottom, under the form.
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={cancelEdits}
                  disabled={saving}
                  aria-label="Cancel editing"
                  className="size-11 px-0 sm:hidden"
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
                <Button variant="outline" onClick={cancelEdits} disabled={saving} className="hidden sm:inline-flex">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form={DETAILS_FORM_ID}
                  loading={saving}
                  disabled={!isDirty}
                  iconLeft={<Save className="size-4" aria-hidden="true" />}
                  className="hidden sm:inline-flex"
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            )
          }
          footer={
            editing && (
              <>
                <span />
                <Button
                  type="submit"
                  form={DETAILS_FORM_ID}
                  size="lg"
                  loading={saving}
                  disabled={!isDirty}
                  iconLeft={<Save className="size-[18px]" aria-hidden="true" />}
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
              </>
            )
          }
          footerClassName="sm:hidden"
        >
          {!editing ? (
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <Detail icon={<UserRound />} label="Name" value={profile?.name} />
              <Detail icon={<Phone />} label="Phone number" value={profile?.phone} />
              <Detail icon={<MapPin />} label="Area" value={profile?.locationText} className="sm:col-span-2" />
              <Detail icon={<FileText />} label="About you" value={profile?.description} className="sm:col-span-2" />
            </dl>
          ) : (
            <>
              {saveError && <Notice tone="error" className="mb-5">{saveError}</Notice>}

              {/* From sm up, two columns: who you are on the left, a few words
                  about you on the right, where it can be as tall as the three
                  fields beside it. Phones keep one column. */}
              <Form pending={saving} id={DETAILS_FORM_ID} onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2 sm:gap-6">
                <div className="flex flex-col gap-5">
                  <TextField
                    label="Name"
                    size="lg"
                    icon={<UserRound />}
                    autoComplete="name"
                    error={errors.name?.message}
                    {...register("name")}
                  />
                  <TextField
                    label="Phone number"
                    size="lg"
                    icon={<Phone />}
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="tel"
                    error={errors.phone?.message}
                    {...register("phone")}
                  />
                  <TextField
                    label="Area"
                    size="lg"
                    icon={<MapPin />}
                    placeholder="For example, Balaji Nagar"
                    labelAside={<Optional />}
                    error={errors.locationText?.message}
                    {...register("locationText")}
                  />
                </div>
                <TextAreaField
                  label="About you"
                  icon={<FileText />}
                  placeholder="A few words about yourself"
                  labelAside={<Optional />}
                  error={errors.description?.message}
                  // Three fields tall beside it (about 14.5rem of text area).
                  className="sm:[&_textarea]:h-[14.5rem]"
                  {...register("description")}
                />
              </Form>
            </>
          )}
        </Card>

        <Card title="Blocked people" className="lg:col-start-2 lg:self-start" icon={<Ban />}>
          <div className="mt-4">
            <BlockedPeople />
          </div>
        </Card>

        {pendingPhoto && (
          <PhotoPositionDialog
            file={pendingPhoto}
            onCancel={() => setPendingPhoto(null)}
            onSave={(cropped) => {
              setPendingPhoto(null);
              avatarUploadMutation.mutate(cropped);
            }}
          />
        )}
        {choosingAvatar && (
          <AvatarPicker
            current={profile?.avatarUrl ? null : resolvePreset(profile?.avatarPreset, profile?.id ?? "").id}
            onChoose={(preset) => {
              setAvatarError("");
              avatarChooseMutation.mutate(preset);
            }}
            onClose={() => setChoosingAvatar(false)}
          />
        )}
        {settingsOpen && (
          <SettingsPanel
            email={profile?.email}
            isAdmin={profile?.isAdmin}
            onClose={() => setSettingsOpen(false)}
            // Opens over the settings panel, so cancelling lands back in it.
            onDeleteAccount={() => setDeletingAccount(true)}
          />
        )}
        {deletingAccount && <DeleteAccountDialog onClose={() => setDeletingAccount(false)} />}
      </div>
    </div>
  );
}
