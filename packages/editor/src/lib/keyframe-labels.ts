import {
  ANIMATABLE,
  CLIP_KIND,
  type Clip,
  findProperty,
  LOOP_MODE,
  type LoopMode,
  PLATFORM_CATALOGUE,
  type TextUnit,
} from "clavid-engine/timeline";
import { easingLabel } from "./easing-choices";
import { elementRows } from "./element-rows";
import { type ShownValue, showValue } from "./element-values";
import { humanize } from "./glossary";
import { easingAfter } from "./keyframe-edits";
import { KEY_SEGMENT, KEYFRAME_SOURCE, type KeyframeTrack, type KeySegment } from "./keyframes";

export type ClipProperty = (typeof ANIMATABLE)[number];

const round = (n: number, digits = 0) => Number(n.toFixed(digits)).toString();

/** A clip's own animatable settings in plain words and units. */
const CLIP_LOOK: { readonly [K in ClipProperty]: { label: string; show: (n: number) => string } } =
  {
    x: { label: "Left", show: (n) => `${round(n)} px` },
    y: { label: "Top", show: (n) => `${round(n)} px` },
    width: { label: "Width", show: (n) => `${round(n)} px` },
    height: { label: "Height", show: (n) => `${round(n)} px` },
    scale: { label: "Size", show: (n) => `${round(n, 2)}×` },
    rotation: { label: "Turn", show: (n) => `${round(n, 1)}°` },
    opacity: { label: "Opacity", show: (n) => `${round(n * 100)}%` },
    volume: { label: "Volume", show: (n) => `${round(n * 100)}%` },
  };

export const isClipProperty = (property: string): property is ClipProperty =>
  ANIMATABLE.some((name) => name === property);

export const clipPropertyLabel = (property: ClipProperty) => CLIP_LOOK[property].label;

const clipLook = (property: string) => (isClipProperty(property) ? CLIP_LOOK[property] : undefined);

const UNIT_PREFIX = {
  word: "Each word",
  line: "Each line",
  letter: "Each letter",
} as const satisfies Record<TextUnit, string>;

const SEGMENT_WORDS = {
  linear: "Steady",
  eased: "Eased",
  hold: "Holds, then jumps",
} as const satisfies Record<KeySegment, string>;

export const AFTER_LAST = {
  none: "Then stays",
  loop: "Then repeats",
  "ping-pong": "Then plays back",
} as const satisfies Record<LoopMode, string>;

const elementOf = (track: KeyframeTrack, clip: Clip) =>
  clip.kind === CLIP_KIND.composition
    ? elementRows(clip).find((row) => row.element.id === track.element)?.element
    : undefined;

export const definitionOf = (track: KeyframeTrack, clip: Clip) => {
  const element = elementOf(track, clip);
  return element
    ? findProperty(PLATFORM_CATALOGUE, track.property, element.primitive, element.geometry)
    : undefined;
};

/** What a track moves: "Opacity", "Each word: opacity", a value's name. */
export const trackLabel = (track: KeyframeTrack, clip: Clip): string => {
  switch (track.source) {
    case KEYFRAME_SOURCE.clip:
      return clipLook(track.property)?.label ?? humanize(track.property);
    case KEYFRAME_SOURCE.var:
      return humanize(track.property);
    case KEYFRAME_SOURCE.element:
      return definitionOf(track, clip)?.label ?? humanize(track.property);
    case KEYFRAME_SOURCE.units: {
      const by = elementOf(track, clip)?.units?.by;
      const label = (definitionOf(track, clip)?.label ?? humanize(track.property)).toLowerCase();
      return by ? `${UNIT_PREFIX[by]}: ${label}` : humanize(track.property);
    }
  }
};

/** A value on this track in plain words: the clip's units, or the catalogue's reading for a part. */
export const keyText = (track: KeyframeTrack, value: unknown, clip: Clip): ShownValue => {
  const look = track.source === KEYFRAME_SOURCE.clip ? clipLook(track.property) : undefined;
  if (look && typeof value === "number") return { text: look.show(value), swatches: [] };
  return showValue(value, definitionOf(track, clip));
};

/** How the value moves on from the key at `index`, or what happens after the last one. */
export const moveText = (track: KeyframeTrack, index: number): string => {
  const key = track.keys[index];
  if (!key?.segment) return AFTER_LAST[track.loop ?? LOOP_MODE.none];
  const easing = easingAfter(track, index);
  if (key.segment === KEY_SEGMENT.linear || typeof easing !== "string")
    return SEGMENT_WORDS[key.segment];
  return easingLabel(track.source, easing);
};
