import {
  CLIP_KIND,
  type Element,
  isPoint,
  type OpCall,
  PRIMITIVE,
  type Timeline,
  type VisualClip,
} from "clavid-engine/timeline";
import { clipOf } from "./clip-moves";
import { elementRows, type TimelineSelection } from "./element-rows";
import { inParent, type PictureBox, type Point } from "./picture-box";

/** Which edges a handle moves: -1 left or top, 1 right or bottom, 0 neither. */
export type Handle = { x: -1 | 0 | 1; y: -1 | 0 | 1 };

/** How a thing grows from its corners: its box, its box and letters, or everything in it at once. */
const GROWTHS = ["box", "text", "scale"] as const;
type Growth = (typeof GROWTHS)[number];
const GROWTH = { box: "box", text: "text", scale: "scale" } as const satisfies {
  readonly [K in Growth]: K;
};

type Key = { frame: number; value: unknown };
type Keys = Readonly<Record<string, readonly Key[]>>;

/** A clip or layer on the picture, and what a person can change about its place by hand. */
export type PictureThing = {
  selection: TimelineSelection;
  movable: boolean;
  sides: boolean;
  corners: boolean;
  growth: Growth;
  /** Why it can't be moved, in the person's words. */
  note: string | undefined;
  move: (by: Point) => OpCall[];
  resize: (box: PictureBox, handle: Handle, by: Point, free: boolean) => OpCall[];
};

const SMALLEST_PX = 8;
const LOCKED_NOTE = "This track is locked";
const GROUPED_NOTE = "Placed by its group: pick the group to move it";
const SET_NOTE = "Its place is worked out for it, so it can't be dragged";
const SIZE_SETTINGS = ["width", "height"] as const;

const round = (value: number) => Math.round(value * 100) / 100;
const place = (value: number) => Math.round(value);

const shifted = (keys: readonly Key[], by: number) =>
  keys.map((key) => ({
    ...key,
    value: typeof key.value === "number" ? place(key.value + by) : key.value,
  }));

type Resized = { width: number; height: number; factor: number; shift: Point };

/** The new size, and how far the box has to move so the edge or corner across from the handle stays put. */
const resized = (
  box: PictureBox,
  handle: Handle,
  by: Point,
  thing: { scale: boolean; free: boolean },
): Resized => {
  const { width, height } = box.size;
  const wide = width + handle.x * by.x;
  const high = height + handle.y * by.y;
  const corner = handle.x !== 0 && handle.y !== 0;
  const together = corner && !thing.free;
  const smallest = SMALLEST_PX / Math.max(1, Math.min(width, height));
  const along = (wide * width + high * height) / Math.max(1, width * width + height * height);
  const factor = together ? Math.max(Math.min(1, smallest), along) : 1;
  const size = {
    width: together ? width * factor : Math.max(SMALLEST_PX, wide),
    height: together ? height * factor : Math.max(SMALLEST_PX, high),
  };
  const still = { x: (1 - handle.x) / 2, y: (1 - handle.y) / 2 };
  const { anchor } = box;
  const fixed = { x: still.x * width - anchor.x, y: still.y * height - anchor.y };
  if (thing.scale) {
    const shift = inParent(box, { x: (1 - factor) * fixed.x, y: (1 - factor) * fixed.y });
    return { width, height, factor, shift };
  }
  const share = { x: anchor.x / Math.max(1, width), y: anchor.y / Math.max(1, height) };
  const next = { x: share.x * size.width, y: share.y * size.height };
  const before = inParent(box, fixed);
  const after = inParent(box, {
    x: still.x * size.width - next.x,
    y: still.y * size.height - next.y,
  });
  const shift = {
    x: anchor.x + before.x - next.x - after.x,
    y: anchor.y + before.y - next.y - after.y,
  };
  return { ...size, factor, shift };
};

const clipThing = (timeline: Timeline, clip: VisualClip, locked: boolean): PictureThing => {
  const keys: Keys = clip.keyframes ?? {};
  const box = clip.box ?? { x: 0, y: 0, width: timeline.width, height: timeline.height };
  const scales = clip.kind === CLIP_KIND.composition;
  const sizeMoves = "width" in keys || "height" in keys || "scale" in keys;
  const update = (next: Partial<typeof box>, more: object = {}): OpCall => {
    const by = { x: (next.x ?? box.x) - box.x, y: (next.y ?? box.y) - box.y };
    const keyframes = {
      ...keys,
      ...(keys.x && { x: shifted(keys.x, by.x) }),
      ...(keys.y && { y: shifted(keys.y, by.y) }),
    };
    const moving = keys.x !== undefined || keys.y !== undefined;
    return {
      op: "update_clip",
      input: {
        clipId: clip.id,
        set: { box: { ...box, ...next }, keyframes: moving ? keyframes : clip.keyframes, ...more },
      },
    };
  };
  return {
    selection: { clip: clip.id },
    movable: !locked,
    sides: !locked && !scales && !sizeMoves,
    corners: !locked && !sizeMoves,
    growth: scales ? GROWTH.scale : GROWTH.box,
    note: locked ? LOCKED_NOTE : undefined,
    move: (by) => [update({ x: place(box.x + by.x), y: place(box.y + by.y) })],
    resize: (picture, handle, by, free) => {
      const next = resized(picture, handle, by, { scale: scales, free });
      const at = { x: place(box.x + next.shift.x), y: place(box.y + next.shift.y) };
      if (scales) return [update(at, { scale: round((clip.scale ?? 1) * next.factor) })];
      return [update({ ...at, width: place(next.width), height: place(next.height) })];
    },
  };
};

const PIN_SHARE = { left: 0, top: 0, right: 1, bottom: 1 } as const;
type PinSide = keyof typeof PIN_SHARE;

/** How much of a growing pinned layer goes left or up by itself: none, half or all of it. */
const pinShare = (pin: unknown, sides: readonly PinSide[]) => {
  if (typeof pin !== "string" || pin === "none") return 0;
  const side = sides.find((each) => pin.split("-").includes(each));
  return side === undefined ? 0.5 : PIN_SHARE[side];
};

const growthOf = (element: Element): Growth => {
  switch (element.primitive) {
    case PRIMITIVE.text:
      return GROWTH.text;
    case PRIMITIVE.group:
    case PRIMITIVE.repeater:
      return GROWTH.scale;
    default:
      return GROWTH.box;
  }
};

const elementThing = (
  clip: VisualClip,
  element: Element,
  box: PictureBox | undefined,
  locked: boolean,
): PictureThing => {
  const props: Readonly<Record<string, unknown>> = element.props;
  const keys: Keys = element.keyframes ?? {};
  const replaced = new Set(Object.values(element.overrides ?? {}).flatMap(Object.keys));
  const still = (name: string) => !(name in keys) && !replaced.has(name);
  const isSet = (name: string) => typeof props[name] === "number" && still(name);
  const settable = (name: string) => {
    if (replaced.has(name)) return false;
    if (keys[name]) return keys[name].every((key) => typeof key.value === "number");
    return props[name] === undefined || typeof props[name] === "number";
  };
  const growth = growthOf(element);
  const placed = settable("x") && settable("y");
  const inRow = box?.free === false;
  const movable = !locked && placed && !inRow;
  const sized = SIZE_SETTINGS.every(isSet);
  const scale = props.scale ?? { x: 1, y: 1 };
  const grows = growth === GROWTH.scale ? isPoint(scale) && still("scale") && movable : sized;
  const resizable = !locked && (movable || inRow) && grows;

  const update = (by: Point, change: Record<string, unknown> = {}): OpCall[] => {
    const next = { ...change };
    const moved: Record<string, readonly Key[]> = {};
    for (const [name, amount] of [
      ["x", by.x],
      ["y", by.y],
    ] as const) {
      if (inRow) continue;
      const track = keys[name];
      const now = props[name];
      if (track) moved[name] = shifted(track, amount);
      else next[name] = place((typeof now === "number" ? now : 0) + amount);
    }
    const input = { clipId: clip.id, elementId: element.id, props: next, keyframes: moved };
    return [{ op: "update_element", input }];
  };

  const note = () => {
    if (locked) return LOCKED_NOTE;
    if (inRow) return GROUPED_NOTE;
    return placed ? undefined : SET_NOTE;
  };

  return {
    selection: { clip: clip.id, element: element.id },
    movable,
    sides: resizable && growth !== GROWTH.scale,
    corners: resizable,
    growth,
    note: note(),
    move: (by) => update(by),
    resize: (picture, handle, by, free) => {
      const next = resized(picture, handle, by, { scale: growth === GROWTH.scale, free });
      if (growth === GROWTH.scale && isPoint(scale)) {
        const grown = { x: round(scale.x * next.factor), y: round(scale.y * next.factor) };
        return update(next.shift, { scale: grown });
      }
      const change: Record<string, unknown> = {
        width: place(next.width),
        height: place(next.height),
      };
      if (growth === GROWTH.text && next.factor !== 1 && still("fontSize")) {
        const letters = typeof props.fontSize === "number" ? props.fontSize : 64;
        change.fontSize = Math.max(1, round(letters * next.factor));
        if (isSet("letterSpacing"))
          change.letterSpacing = round(Number(props.letterSpacing) * next.factor);
      }
      const pinned = {
        x: pinShare(props.pin, ["left", "right"]) * (next.width - picture.size.width),
        y: pinShare(props.pin, ["top", "bottom"]) * (next.height - picture.size.height),
      };
      return update({ x: next.shift.x + pinned.x, y: next.shift.y + pinned.y }, change);
    },
  };
};

const isLocked = (timeline: Timeline, clipId: string) =>
  timeline.tracks.some((track) => track.locked && track.clips.some((clip) => clip.id === clipId));

/** The selected clip or layer as something on the picture; undefined for sound, or when it is gone. */
export const pictureThing = (
  timeline: Timeline,
  selection: TimelineSelection,
  box: PictureBox | undefined,
): PictureThing | undefined => {
  const clip = clipOf(timeline, selection.clip);
  if (!clip || clip.kind === CLIP_KIND.audio) return undefined;
  const locked = isLocked(timeline, clip.id);
  if (selection.element === undefined) return clipThing(timeline, clip, locked);
  if (clip.kind !== CLIP_KIND.composition) return undefined;
  const row = elementRows(clip).find(({ element }) => element.id === selection.element);
  return row && elementThing(clip, row.element, box, locked);
};
