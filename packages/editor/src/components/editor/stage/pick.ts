import { CLIP_KIND, PRIMITIVE, type Timeline } from "clavid-engine/timeline";
import { clipOf } from "@/lib/clip-moves";
import { elementRows, type TimelineSelection } from "@/lib/element-rows";
import { cornersOf, measure, type Point } from "@/lib/picture-box";

const CLIPS = "[data-clip]";
const LAYERS = "[data-element]";
const CLEAR = "rgba(0, 0, 0, 0)";
/** At most this many neighbours are lined up with: more would snap everywhere. */
const MOST_NEIGHBOURS = 40;

export const drawnNode = (page: Document, { clip, element }: TimelineSelection) => {
  const holder = page.querySelector<HTMLElement>(`[data-clip="${CSS.escape(clip)}"]`);
  if (!holder || element === undefined) return holder ?? undefined;
  return holder.querySelector<HTMLElement>(`[data-element="${CSS.escape(element)}"]`) ?? undefined;
};

const isPainted = (node: Element) => {
  const style = node.ownerDocument.defaultView?.getComputedStyle(node);
  return style?.backgroundColor !== CLEAR || style.backgroundImage !== "none";
};

const pickedFrom = (timeline: Timeline, node: Element): TimelineSelection | undefined => {
  const holder = node.closest<HTMLElement>(CLIPS);
  const id = holder?.dataset.clip;
  if (!holder || id === undefined) return undefined;
  const clip = clipOf(timeline, id);
  const locked = timeline.tracks.some(
    (track) => track.locked && track.clips.some((each) => each.id === id),
  );
  if (!clip || locked || clip.kind === CLIP_KIND.audio) return undefined;
  if (clip.kind === CLIP_KIND.composition) {
    const layer = node.closest<HTMLElement>(LAYERS);
    const row = elementRows(clip).find(({ element }) => element.id === layer?.dataset.element);
    if (!layer || !row) return undefined;
    const holds =
      row.element.primitive === PRIMITIVE.group || row.element.primitive === PRIMITIVE.repeater;
    if (holds && !isPainted(layer)) return undefined;
    return { clip: id, element: row.element.id };
  }
  const isWords = clip.kind === CLIP_KIND.text || clip.kind === CLIP_KIND.subtitle;
  const besideWords = node === holder || node.parentElement === holder;
  return isWords && besideWords ? undefined : { clip: id };
};

/** The front thing drawn at a point of the preview, past locked tracks and the empty parts of groups. */
export const pickAt = (page: Document, timeline: Timeline, { x, y }: Point) => {
  for (const node of page.elementsFromPoint(x, y)) {
    if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const found = pickedFrom(timeline, node);
    if (found) return found;
  }
  return undefined;
};

export type Lines = { x: readonly number[]; y: readonly number[] };

/** The edges and middles to line up with: those of the video, and of what is drawn beside the node. */
export const linesAround = (node: HTMLElement): Lines => {
  const stage = node.closest("[lang]")?.getBoundingClientRect();
  if (!stage) return { x: [], y: [] };
  const neighbours = [...(node.parentElement?.children ?? [])]
    .filter((each) => each !== node && each.matches(LAYERS))
    .slice(0, MOST_NEIGHBOURS)
    .map((each) => each.getBoundingClientRect());
  const boxes = [stage, ...neighbours.filter((box) => box.width > 0 && box.height > 0)];
  return {
    x: boxes.flatMap((box) => [box.left, box.left + box.width / 2, box.right]),
    y: boxes.flatMap((box) => [box.top, box.top + box.height / 2, box.bottom]),
  };
};

/** The upright rectangle around the node, turned or not. */
export const boundsOf = (node: HTMLElement) => {
  const box = measure(node);
  if (!box) return undefined;
  const corners = cornersOf(box);
  const xs = corners.map(({ x }) => x);
  const ys = corners.map(({ y }) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};

export const fillsPicture = (node: HTMLElement) => {
  const own = node.getBoundingClientRect();
  const stage = node.closest("[lang]")?.getBoundingClientRect();
  return stage !== undefined && own.width >= stage.width - 1 && own.height >= stage.height - 1;
};
