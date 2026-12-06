import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const OUTPUT_SIZE = 800;
const KEY_STEP = 0.03;

type View = { zoom: number; x: number; y: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// Choosing which part of a photo shows in the circle, instead of always its
// centre. Everything is measured in viewport widths (1 = the circle's
// diameter), so the layout can resize without the position drifting. The
// photo starts at the smallest size that still covers the circle; x and y are
// how far its centre is from the circle's, held so the photo always covers it
// and no empty corner shows. What's saved is the square the circle shows,
// cut out on a canvas, so the result is exactly what was on screen.
//
// Move by dragging or with the arrow keys; zoom with the slider, + and -, the
// wheel, or a pinch.
export function PhotoPositionDialog({
  file,
  onCancel,
  onSave,
}: {
  file: File;
  onCancel: () => void;
  onSave: (cropped: File) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ view: View; x: number; y: number; distance: number } | null>(null);

  // Read as a data address rather than an object URL: nothing to release, and
  // nothing to go wrong when React runs the effect twice in development.
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setUrl(String(reader.result));
    reader.onerror = () => setFailed(true);
    reader.readAsDataURL(file);
    return () => {
      reader.onload = null;
      reader.onerror = null;
    };
  }, [file]);

  // The photo's size in viewport widths at a zoom, and how far it can move.
  const size = (zoom: number) => {
    if (!natural) return { w: 1, h: 1 };
    const cover = Math.max(1 / natural.w, 1 / natural.h);
    return { w: natural.w * cover * zoom, h: natural.h * cover * zoom };
  };
  const limit = (next: View): View => {
    const zoom = clamp(next.zoom, MIN_ZOOM, MAX_ZOOM);
    const { w, h } = size(zoom);
    return { zoom, x: clamp(next.x, -(w - 1) / 2, (w - 1) / 2), y: clamp(next.y, -(h - 1) / 2, (h - 1) / 2) };
  };
  const update = (change: (v: View) => View) => setView((v) => limit(change(v)));

  // The wheel needs preventDefault, which a passive React handler can't call.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      update((v) => ({ ...v, zoom: v.zoom * Math.exp(-e.deltaY * 0.002) }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natural]);

  const startGesture = () => {
    const points = [...pointers.current.values()];
    const [a, b] = points;
    gesture.current = {
      view,
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
      distance: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
    };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startGesture();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current || !frame.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const points = [...pointers.current.values()];
    const [a, b] = points;
    const box = frame.current.getBoundingClientRect().width;
    const start = gesture.current;
    const centreX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const centreY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    const zoom = b && start.distance ? start.view.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / start.distance) : start.view.zoom;
    setView(limit({ zoom, x: start.view.x + (centreX - start.x) / box, y: start.view.y + (centreY - start.y) / box }));
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    // A finger lifted from a pinch: the one left carries on as a drag from here.
    if (pointers.current.size) startGesture();
    else gesture.current = null;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    if (moves[e.key]) {
      e.preventDefault();
      const [dx, dy] = moves[e.key];
      update((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      update((v) => ({ ...v, zoom: v.zoom + 0.2 }));
    } else if (e.key === "-") {
      e.preventDefault();
      update((v) => ({ ...v, zoom: v.zoom - 0.2 }));
    }
  };

  const save = () => {
    const img = image.current;
    if (!img || !natural) return;
    setSaving(true);
    const { w, h } = size(view.zoom);
    // Where the circle's top-left corner falls on the photo, in its own pixels.
    const left = 0.5 + view.x - w / 2;
    const top = 0.5 + view.y - h / 2;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUTPUT_SIZE;
    canvas.getContext("2d")?.drawImage(
      img,
      (-left / w) * natural.w,
      (-top / h) * natural.h,
      natural.w / w,
      natural.h / h,
      0,
      0,
      OUTPUT_SIZE,
      OUTPUT_SIZE
    );
    canvas.toBlob(
      (blob) => {
        if (!blob) return setFailed(true);
        onSave(new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.92
    );
  };

  const { w, h } = size(view.zoom);

  return (
    <Dialog
      title="Position your photo"
      description="Drag to choose what shows in the circle, and zoom to fit."
      onClose={onCancel}
    >
      {failed ? (
        <>
          <Notice tone="error">This photo can't be opened. Try a JPEG, PNG or WebP image.</Notice>
          <Button variant="outline" size="lg" fullWidth className="mt-6" onClick={onCancel}>
            Close
          </Button>
        </>
      ) : (
        <>
          <div
            ref={frame}
            role="group"
            tabIndex={0}
            aria-label="Photo position. Use the arrow keys to move it, and plus and minus to zoom."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onKeyDown={onKeyDown}
            // touch-none so dragging moves the photo instead of scrolling the sheet.
            className="relative mx-auto aspect-square w-full max-w-72 cursor-grab touch-none select-none overflow-hidden rounded-full bg-canvas ring-1 ring-inset ring-fg/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf active:cursor-grabbing"
          >
            {url && (
              <img
                ref={image}
                src={url}
                alt=""
                draggable={false}
                onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                onError={() => setFailed(true)}
                className="pointer-events-none absolute max-w-none"
                style={{
                  width: `${w * 100}%`,
                  height: `${h * 100}%`,
                  left: `${(0.5 + view.x - w / 2) * 100}%`,
                  top: `${(0.5 + view.y - h / 2) * 100}%`,
                  visibility: natural ? "visible" : "hidden",
                }}
              />
            )}
          </div>

          <div className="mx-auto mt-5 flex max-w-72 items-center gap-3 text-fg-muted">
            <Minus className="size-4 shrink-0" aria-hidden="true" />
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={view.zoom}
              onChange={(e) => update((v) => ({ ...v, zoom: Number(e.target.value) }))}
              aria-label="Zoom"
              className="h-11 w-full cursor-pointer accent-leaf"
            />
            <Plus className="size-4 shrink-0" aria-hidden="true" />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button variant="outline" size="lg" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
            <Button size="lg" onClick={save} loading={saving} disabled={!natural}>
              Use photo
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
