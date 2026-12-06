import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";

export type SegmentDir = "left" | "right";

const DRAG_THRESHOLD = 4;

// Drives a segmented control's sliding knob: which way it last moved (so the
// leading edge can lead), and dragging it across the track, choosing each
// segment the pointer passes over so the change is live [01 §4: respond from
// the first pixel]. A plain tap isn't captured, so the buttons stay real
// buttons; capture starts only once the pointer has moved a few pixels, and
// stays with the track if the finger slides off it [01 §10].
//
// The knob is placed with `left`/`right` from CSS (`--seg` is one segment's
// width, `--pad` the track's padding), so the segments can be a different size
// on phones and desktops without this hook knowing.
export function useSegmentedDrag(count: number, index: number, onChange: (index: number) => void) {
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; id: number } | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);

  // The direction of the last change, worked out from the index itself so a
  // change made elsewhere (another toggle, another tab) animates too. Unset
  // until something moves, so the first paint doesn't slide in.
  const [seen, setSeen] = useState(index);
  const [dir, setDir] = useState<SegmentDir>();
  if (index !== seen) {
    setSeen(index);
    setDir(index > seen ? "right" : "left");
  }

  const choose = (next: number) => {
    if (next !== index) onChange(next);
  };

  const nearest = (clientX: number) => {
    const first = track.current?.querySelector("button")?.getBoundingClientRect();
    if (!first) return index;
    return Math.min(count - 1, Math.max(0, Math.floor((clientX - first.left) / first.width)));
  };

  const trackProps = {
    ref: track,
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.button !== 0) return;
      start.current = { x: e.clientX, id: e.pointerId };
      moved.current = false;
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const s = start.current;
      if (!s || e.pointerId !== s.id) return;
      if (!moved.current) {
        if (Math.abs(e.clientX - s.x) < DRAG_THRESHOLD) return;
        moved.current = true;
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      choose(nearest(e.clientX));
    },
    onPointerUp() {
      start.current = null;
      setDragging(false);
    },
    onPointerCancel() {
      start.current = null;
      setDragging(false);
    },
    // A drag that ends over a button shouldn't also count as pressing it.
    onClickCapture(e: MouseEvent) {
      if (moved.current) {
        e.stopPropagation();
        e.preventDefault();
        moved.current = false;
      }
    },
  };

  const knobStyle: CSSProperties = {
    left: `calc(var(--pad) + var(--seg) * ${index})`,
    right: `calc(var(--pad) + var(--seg) * ${count - 1 - index})`,
  };

  return { dir, dragging, choose, trackProps, knobStyle };
}
