import type { Clip, Timeline } from "clavid-engine/timeline";
import { useEffect, useRef, useState } from "react";
import type { FrameStore } from "@/components/player/frame-store";
import { CLIP_GRIP, type ClipGrip, clipOf, dragOps, snapPoints } from "@/lib/clip-moves";
import { edgeScroll } from "@/lib/edge-scroll";
import { type TriedOps, tryOps } from "@/lib/try-ops";
import { type EditVideo, MAX_LABEL } from "@/lib/use-videos";
import { clipLabel } from "./clip-pill";

const DRAG_STARTS_PX = 4;
const SNAP_PX = 8;
const CANCEL_KEY = "Escape";
/** Before the page's own keys, so Escape stops the drag and keeps what is selected. */
const FIRST = { capture: true };

/** The id of the track row under the pointer. */
const trackAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-track]")?.dataset.track;

export type ClipDragOptions = {
  timeline: Timeline;
  frames: FrameStore;
  perFrame: number;
  scroller: HTMLElement | null;
  /** How much of the scroller's left side the track names cover. */
  headerWidth: number;
  /** Left out, clips cannot be dragged. */
  onEdit: EditVideo | undefined;
};

/** Moves and trims clips with the pointer: the timeline shows the result at once, and it is saved on release. */
export const useClipDrag = ({
  timeline,
  frames,
  perFrame,
  scroller,
  headerWidth,
  onEdit,
}: ClipDragOptions) => {
  const [shown, setShown] = useState<Timeline>();
  const [held, setHeld] = useState<string>();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  const press = (e: React.PointerEvent, pressed: Clip, grip: ClipGrip) => {
    if (!onEdit || e.button !== 0) return;
    stop.current?.();
    const base = shown ?? timeline;
    const clip = clipOf(base, pressed.id);
    if (!clip) return;
    const from = { x: e.clientX, scroll: scroller?.scrollLeft ?? 0 };
    const points = snapPoints(base, clip.id, frames.get());
    let result: TriedOps | undefined;
    let moving = false;
    let last: PointerEvent | undefined;
    const edges = scroller && edgeScroll(scroller, headerWidth, () => last && move(last));

    const move = (m: PointerEvent) => {
      const px = m.clientX - from.x + (scroller?.scrollLeft ?? 0) - from.scroll;
      const upDown = Math.abs(m.clientY - e.clientY);
      if (!moving && Math.max(Math.abs(px), upDown) < DRAG_STARTS_PX) return;
      moving = true;
      last = m;
      edges?.follow(m.clientX);
      setHeld(clip.id);
      const ops = dragOps({
        timeline: base,
        clip,
        grip,
        by: Math.round(px / perFrame),
        trackId: grip === CLIP_GRIP.move ? trackAt(m.clientX, m.clientY) : undefined,
        points,
        reach: m.altKey ? 0 : Math.round(SNAP_PX / perFrame),
      });
      const next = tryOps(base, ops);
      if (!next) return;
      result = next;
      setShown(next.timeline);
    };
    const release = () => {
      stop.current?.();
      if (!result || result.ops.length === 0) {
        setShown(undefined);
        return;
      }
      const saved = result.timeline;
      const verb = grip === CLIP_GRIP.move ? "Moved" : "Trimmed";
      const label = `${verb} ${clipLabel(clip, base)}`.slice(0, MAX_LABEL);
      void onEdit({ label, ops: result.ops }).then(() =>
        setShown((now) => (now === saved ? undefined : now)),
      );
    };
    const cancel = () => {
      stop.current?.();
      setShown(undefined);
    };
    const onKey = (k: KeyboardEvent) => {
      if (k.key !== CANCEL_KEY) return;
      k.preventDefault();
      cancel();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", onKey, FIRST);
    stop.current = () => {
      edges?.stop();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", onKey, FIRST);
      stop.current = undefined;
      setHeld(undefined);
    };
  };

  return { shown: shown ?? timeline, held, press };
};
