import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { AVATAR_PRESETS } from "@/lib/avatarPresets";
import { Dialog } from "@/components/ui/Dialog";
import { PresetArt } from "@/components/ui/Avatar";
import { useDialogClose } from "@/components/ui/dialogClose";

function Choices({ current, onChoose }: { current: string | null; onChoose: (id: string) => void }) {
  const close = useDialogClose();
  return (
    <div role="radiogroup" aria-label="Default avatars" className="grid grid-cols-4 gap-3 sm:gap-4">
      {AVATAR_PRESETS.map((preset) => {
        const selected = preset.id === current;
        return (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={preset.label}
            onClick={() => {
              if (!selected) onChoose(preset.id);
              close();
            }}
            className={cn(
              "relative aspect-square cursor-pointer overflow-hidden rounded-full ring-2 ring-offset-2 ring-offset-raised transition-shadow duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-leaf",
              selected ? "ring-leaf" : "ring-transparent hover:ring-fg/20"
            )}
          >
            <PresetArt preset={preset} />
            {selected && (
              <span className="absolute inset-0 grid place-items-center bg-black/25 text-white">
                <Check className="size-6" strokeWidth={3} aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// Our default avatars, for anyone who'd rather not use a photo. Picking one
// saves it at once and closes; it replaces any photo they had.
export function AvatarPicker({
  current,
  onChoose,
  onClose,
}: {
  // The one showing now, or null while a photo is.
  current: string | null;
  onChoose: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title="Choose an avatar" onClose={onClose}>
      <Choices current={current} onChoose={onChoose} />
    </Dialog>
  );
}
