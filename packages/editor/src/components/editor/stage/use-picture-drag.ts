import type { OpCall, Timeline } from "clavid-engine/timeline";
import { useEffect, useRef, useState } from "react";
import type { TimelineSelection } from "@/lib/element-rows";
import { inside, measure, type Point } from "@/lib/picture-box";
import { type Handle, type PictureThing, pictureThing } from "@/lib/picture-moves";
import { snapTo } from "@/lib/snapping";
import { type TriedOps, tryOps } from "@/lib/try-ops";
import { type EditVideo, MAX_LABEL } from "@/lib/use-videos";
import { boundsOf, drawnNode, type Lines, linesAround } from "./pick";
import { thingName } from "./thing-name";

const DRAG_STARTS_PX = 3;
const SNAP_PX = 6;
const CANCEL_KEY = "Escape";
/** Before the page's own keys, so Escape stops the drag and keeps what is selected. */
const FIRST = { capture: true };
const STRAIGHT: Point = { x: 0, y: 0 };
const NO_LINES: Lines = { x: [], y: [] };

export type PictureEditing = {
  timeline: Timeline;
  page: Document | undefined;
  onEdit: EditVideo;
  /** Shows the video as it would become; undefined goes back to the saved one. */
  onTry: React.Dispatch<React.SetStateAction<Timeline | undefined>>;
};

/** Moves and resizes the selected thing with the pointer or the arrow keys: the preview shows it at once, and it is saved at the end. */
export const usePictureDrag = ({ timeline, page, onEdit, onTry }: PictureEditing) => {
  const [lines, setLines] = useState<Lines>(NO_LINES);
  const stop = useRef<() => void>(undefined);
  const nudged = useRef<{ base: Timeline; by: Point; result?: TriedOps }>(undefined);
  useEffect(() => () => stop.current?.(), []);

  const save = (verb: string, selection: TimelineSelection, result: TriedOps) => {
    const saved = result.timeline;
    const label = `${verb} ${thingName(timeline, selection)}`.slice(0, MAX_LABEL);
    void onEdit({ label, ops: result.ops }).then(() =>
      onTry((now) => (now === saved ? undefined : now)),
    );
  };

  const start = (
    e: React.PointerEvent,
    selection: TimelineSelection,
    verb: string,
    opsFor: (by: Point, thing: PictureThing, moved: PointerEvent) => OpCall[],
  ) => {
    stop.current?.();
    let result: TriedOps | undefined;
    let moving = false;
    const node = page && drawnNode(page, selection);
    const thing = pictureThing(timeline, selection, node && measure(node));
    if (!thing) return;

    const move = (m: PointerEvent) => {
      const by = { x: m.clientX - e.clientX, y: m.clientY - e.clientY };
      if (!moving && Math.hypot(by.x, by.y) < DRAG_STARTS_PX) return;
      moving = true;
      const next = tryOps(timeline, opsFor(by, thing, m));
      if (!next) return;
      result = next;
      onTry(next.timeline);
    };
    const release = () => {
      stop.current?.();
      if (result) save(verb, selection, result);
    };
    const cancel = () => {
      stop.current?.();
      onTry(undefined);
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
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", onKey, FIRST);
      stop.current = undefined;
      setLines(NO_LINES);
    };
  };

  const snapped = (by: Point, edges: Lines, around: Lines, off: boolean) => {
    const reach = off ? 0 : SNAP_PX;
    const x = snapTo(
      edges.x.map((edge) => edge + by.x),
      around.x,
      reach,
    );
    const y = snapTo(
      edges.y.map((edge) => edge + by.y),
      around.y,
      reach,
    );
    setLines({ x: x ? [x.line] : [], y: y ? [y.line] : [] });
    return { x: by.x + (x?.by ?? 0), y: by.y + (y?.by ?? 0) };
  };

  const startMove = (e: React.PointerEvent, selection: TimelineSelection) => {
    const node = page && drawnNode(page, selection);
    const box = node && measure(node);
    const bounds = node && boundsOf(node);
    if (!node || !box || !bounds) return;
    const around = linesAround(node);
    const edges = {
      x: [bounds.left, (bounds.left + bounds.right) / 2, bounds.right],
      y: [bounds.top, (bounds.top + bounds.bottom) / 2, bounds.bottom],
    };
    start(e, selection, "Moved", (by, thing, moved) => {
      if (!thing.movable) return [];
      const sideways = Math.abs(by.x) > Math.abs(by.y);
      const straight = sideways ? { x: by.x, y: 0 } : { x: 0, y: by.y };
      const wanted = moved.shiftKey ? straight : by;
      return thing.move(inside(box.parent, snapped(wanted, edges, around, moved.altKey)));
    });
  };

  const startResize = (e: React.PointerEvent, selection: TimelineSelection, handle: Handle) => {
    const node = page && drawnNode(page, selection);
    const box = node && measure(node);
    const bounds = node && boundsOf(node);
    if (!node || !box || !bounds) return;
    const around = linesAround(node);
    const upright = Math.abs(box.own.right.y) < 1e-3 && Math.abs(box.own.down.x) < 1e-3;
    const isSide = handle.x === 0 || handle.y === 0;
    const xEdge = handle.x === 1 ? bounds.right : bounds.left;
    const yEdge = handle.y === 1 ? bounds.bottom : bounds.top;
    const edges = { x: handle.x === 0 ? [] : [xEdge], y: handle.y === 0 ? [] : [yEdge] };
    start(e, selection, "Resized", (by, thing, moved) => {
      const snaps = upright && (isSide || moved.shiftKey);
      const wanted = snaps ? snapped(by, edges, around, moved.altKey) : by;
      return thing.resize(box, handle, inside(box.own, wanted), moved.shiftKey);
    });
  };

  /** Each press adds to the last; the whole walk is one step to undo, saved when the key comes up. */
  const nudge = (selection: TimelineSelection, by: Point) => {
    const walk = nudged.current ?? { base: timeline, by: STRAIGHT };
    const total = { x: walk.by.x + by.x, y: walk.by.y + by.y };
    const node = page && drawnNode(page, selection);
    const thing = pictureThing(walk.base, selection, node && measure(node));
    if (!thing?.movable) return;
    const result = tryOps(walk.base, thing.move(total));
    if (!result) return;
    nudged.current = { base: walk.base, by: total, result };
    onTry(result.timeline);
  };
  const endNudge = (selection: TimelineSelection) => {
    const result = nudged.current?.result;
    nudged.current = undefined;
    if (result) save("Moved", selection, result);
  };

  return { lines, startMove, startResize, nudge, endNudge };
};
