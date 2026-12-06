import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLenis } from "lenis/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { OUT_MS } from "@/lib/motion";
import { Button, type ButtonProps } from "./Button";
import { CloseContext, useDialogClose } from "./dialogClose";

interface DialogProps {
  title: string;
  // A line or two explaining the title, set close under it: they read as one
  // unit, with the larger gap before what follows [23 Layout].
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  // Width on larger screens: md for short messages and small forms, lg for
  // longer forms. Phones always get a full-width sheet.
  size?: "md" | "lg";
  className?: string;
}

const WIDTHS = { md: "sm:max-w-md", lg: "sm:max-w-xl" };

// A button inside a dialog that does the same.
export function DialogClose(props: Extract<ButtonProps, { to?: never }>) {
  const close = useDialogClose();
  return <Button {...props} onClick={close} />;
}

// A native <dialog> opened as a modal: the browser traps focus inside it,
// makes the page behind inert, and closes it on Escape. Rendered only while
// open, so the content inside starts fresh each time.
//
// Phones get a sheet that slides up from the bottom, within thumb reach;
// wider screens get a centred panel that rises 12px into place with a fade (it used to scale up from 0.9, which made text and icons shimmer against each other mid-way)
// [08]. The page behind is dimmed and slightly blurred so it reads as out of
// play [06]. Entry is a transition from @starting-style, over --motion-in.
// Closing by the X, the backdrop or Escape plays it in reverse, slower
// (--motion-out, like the settings panel) before onClose unmounts it; a
// parent that unmounts it itself, after a save, ends it at once. With reduced
// motion it just goes.
export function Dialog({ title, description, onClose, children, size = "md", className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const lenis = useLenis();
  const [closing, setClosing] = useState(false);
  const exitTimer = useRef(0);

  useEffect(() => {
    ref.current?.showModal();
    return () => window.clearTimeout(exitTimer.current);
  }, []);

  const requestClose = () => {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onClose();
    setClosing(true);
    exitTimer.current = window.setTimeout(onClose, OUT_MS);
  };

  // Lenis drives page scrolling, so it would keep scrolling the page under
  // the dialog; pause it while open.
  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      data-closing={closing || undefined}
      // Escape would close it at once; take it through the same exit.
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      // A click on the dialog element itself can only be on the backdrop,
      // since the inner panel covers the whole box.
      onClick={(e) => e.target === e.currentTarget && requestClose()}
      className={cn(
        "m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-hidden open:flex open:flex-col rounded-t-2xl bg-raised text-fg shadow-lift ring-1 ring-inset ring-fg/[0.06] [--field-bg:var(--color-canvas)] [--scrollbar-track:var(--color-raised)]",
        "sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-2xl",
        WIDTHS[size],
        "backdrop:bg-black/60 backdrop:backdrop-blur-[2px] backdrop:transition-opacity backdrop:duration-200 data-closing:backdrop:opacity-0",
        "transition-[opacity,translate] duration-(--motion-in) ease-(--ease-settle) motion-reduce:transition-none",
        "starting:translate-y-full sm:starting:translate-y-3 sm:starting:opacity-0",
        "data-closing:translate-y-full data-closing:duration-(--motion-out) sm:data-closing:translate-y-3 sm:data-closing:opacity-0",
        className
      )}
    >
      <CloseContext.Provider value={requestClose}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain my-2 mr-1.5">
      <div className="py-4 pl-6 pr-3">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-xl font-semibold">
              {title}
            </h2>
            {description && (
              <div id={descriptionId} className="mt-1.5 leading-relaxed text-fg-muted">
                {description}
              </div>
            )}
          </div>
          {/* -mt-1 centres the 36px button on the title's 28px line. */}
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="-mr-2 -mt-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-lifted hover:text-fg focus-visible:outline-2 focus-visible:outline-leaf"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
      </div>
      </CloseContext.Provider>
    </dialog>
  );
}
