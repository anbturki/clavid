import {
  CLIP_KIND,
  type Clip,
  DEFAULT_EASING,
  type EasingCurve,
  type EasingLibrary,
  type EasingRef,
  type ElementKeyframe,
  type Keyframe,
  type LoopMode,
} from "clavid-engine/timeline";
import { elementRows } from "./element-rows";

/** Where a track's keys are stored, so a later edit writes back to the same place. */
export const KEYFRAME_SOURCES = ["clip", "element", "units", "var"] as const;
export type KeyframeSource = (typeof KEYFRAME_SOURCES)[number];
export const KEYFRAME_SOURCE: { readonly [K in KeyframeSource]: K } = {
  clip: "clip",
  element: "element",
  units: "units",
  var: "var",
};

/** How the value travels from a key to the next: straight, along a curve, or jumping in steps. */
export const KEY_SEGMENTS = ["linear", "eased", "hold"] as const;
export type KeySegment = (typeof KEY_SEGMENTS)[number];
export const KEY_SEGMENT: { readonly [K in KeySegment]: K } = {
  linear: "linear",
  eased: "eased",
  hold: "hold",
};

/** A clip's own easing names, or an element's easing reference. */
export type KeyEasing = Keyframe["easing"] | EasingRef;

export type KeyPoint = {
  /** Absolute frame on the video. */
  frame: number;
  value: unknown;
  /** The easing as stored on this key. */
  easing: KeyEasing;
  /** The move from this key to the next; none on the last key. */
  segment: KeySegment | undefined;
};

type TrackBase = {
  id: string;
  clip: string;
  element?: string;
  property: string;
  /** The absolute frame the stored key frames count from. */
  origin: number;
  loop?: LoopMode;
  keys: KeyPoint[];
};

/** `stored` is the keys exactly as the timeline holds them, so values come from the engine's own maths and an edit can write them back. */
export type ClipKeyframeTrack = TrackBase & {
  source: typeof KEYFRAME_SOURCE.clip;
  stored: readonly Keyframe[];
};
export type ElementKeyframeTrack = TrackBase & {
  source: Exclude<KeyframeSource, typeof KEYFRAME_SOURCE.clip>;
  stored: readonly ElementKeyframe[];
};
export type KeyframeTrack = ClipKeyframeTrack | ElementKeyframeTrack;

export type KeyOwner = { clip: string; element?: string };

const byFrame = <T extends { frame: number }>(keys: readonly T[]) =>
  [...keys].sort((a, b) => a.frame - b.frame);

const curveSegment = (curve: EasingCurve): KeySegment =>
  "steps" in curve ? KEY_SEGMENT.hold : KEY_SEGMENT.eased;

/** An element's easing: none, or a name the library lacks, moves in a straight line (as the renderer does). */
const elementSegment = (ref: EasingRef | undefined, library: EasingLibrary): KeySegment => {
  if (ref === undefined) return KEY_SEGMENT.linear;
  if (typeof ref !== "string") return curveSegment(ref);
  const named = Object.hasOwn(library, ref) ? library[ref] : undefined;
  return named ? curveSegment(named) : KEY_SEGMENT.linear;
};

const clipSegment = (easing: Keyframe["easing"]) =>
  (easing ?? DEFAULT_EASING) === "linear" ? KEY_SEGMENT.linear : KEY_SEGMENT.eased;

/** Clip keys: the easing on the later key shapes the move into it. */
const clipKeys = (keys: readonly Keyframe[], origin: number): KeyPoint[] => {
  const sorted = byFrame(keys);
  return sorted.map((key, i) => {
    const next = sorted[i + 1];
    return {
      frame: origin + key.frame,
      value: key.value,
      easing: key.easing,
      segment: next ? clipSegment(next.easing) : undefined,
    };
  });
};

/** Element keys: the easing on a key shapes the move out of it, as in CSS keyframes. */
const elementKeys = (
  keys: readonly ElementKeyframe[],
  origin: number,
  library: EasingLibrary,
): KeyPoint[] => {
  const sorted = byFrame(keys);
  return sorted.map((key, i) => ({
    frame: origin + key.frame,
    value: key.value,
    easing: key.easing,
    segment: i < sorted.length - 1 ? elementSegment(key.easing, library) : undefined,
  }));
};

const trackId = (owner: KeyOwner, source: KeyframeSource, property: string) =>
  [owner.clip, owner.element ?? "", source, property].join("/");

const entries = <T>(record: Partial<Record<string, T>> | undefined) =>
  Object.entries(record ?? {}).flatMap(([name, value]) =>
    value === undefined ? [] : [[name, value] as const],
  );

const clipTracks = (clip: Clip): ClipKeyframeTrack[] => {
  if (clip.kind === CLIP_KIND.subtitle) return [];
  const owner = { clip: clip.id };
  return entries<readonly Keyframe[]>(clip.keyframes).map(([property, keys]) => ({
    id: trackId(owner, KEYFRAME_SOURCE.clip, property),
    ...owner,
    source: KEYFRAME_SOURCE.clip,
    property,
    origin: clip.start,
    stored: keys,
    keys: clipKeys(keys, clip.start),
  }));
};

const compositionTracks = (clip: Clip, library: EasingLibrary): ElementKeyframeTrack[] => {
  if (clip.kind !== CLIP_KIND.composition) return [];
  const owner = { clip: clip.id };
  const vars = entries(clip.vars).flatMap(([property, variable]) =>
    variable.keyframes
      ? [
          {
            id: trackId(owner, KEYFRAME_SOURCE.var, property),
            ...owner,
            source: KEYFRAME_SOURCE.var,
            property,
            origin: clip.start,
            loop: variable.loop,
            stored: variable.keyframes,
            keys: elementKeys(variable.keyframes, clip.start, library),
          },
        ]
      : [],
  );
  const parts = elementRows(clip).flatMap((row) => {
    const part = { clip: clip.id, element: row.element.id };
    const own = entries(row.element.keyframes).map(([property, keys]) => ({
      id: trackId(part, KEYFRAME_SOURCE.element, property),
      ...part,
      source: KEYFRAME_SOURCE.element,
      property,
      origin: row.start,
      loop: row.element.loops?.[property],
      stored: keys,
      keys: elementKeys(keys, row.start, library),
    }));
    const units = row.element.units;
    const pieces = entries(units?.keyframes).map(([property, keys]) => ({
      id: trackId(part, KEYFRAME_SOURCE.units, property),
      ...part,
      source: KEYFRAME_SOURCE.units,
      property,
      origin: row.start,
      loop: units?.loops?.[property],
      stored: keys,
      keys: elementKeys(keys, row.start, library),
    }));
    return [...own, ...pieces];
  });
  return [...vars, ...parts];
};

/** Every keyframed property of a clip and its parts, keys at absolute frames, in one shape whatever stores them. */
export const keyframeTracks = (clip: Clip, library: EasingLibrary = {}): KeyframeTrack[] => [
  ...clipTracks(clip),
  ...compositionTracks(clip, library),
];

/** A part's own tracks, or a clip's (its own keys and its values) when no part is named. */
export const tracksOf = (tracks: readonly KeyframeTrack[], owner: KeyOwner) =>
  tracks.filter((track) => track.clip === owner.clip && track.element === owner.element);

/** Every frame that holds a key, once each and in order. */
export const keyTimes = (tracks: readonly KeyframeTrack[]) =>
  [...new Set(tracks.flatMap((track) => track.keys.map((key) => key.frame)))].sort((a, b) => a - b);

export const keyAt = (track: KeyframeTrack, frame: number) =>
  track.keys.find((key) => key.frame === frame);

type ClipHolder = { tracks: readonly { clips: readonly Clip[] }[] };

/** The keys Shift+Up and Shift+Down walk: the picked clip's or part's, or every key in the video when nothing is picked. */
export const selectionKeyTimes = (
  timeline: ClipHolder,
  selection: KeyOwner | undefined,
  library: EasingLibrary = {},
) => {
  const clips = timeline.tracks.flatMap((track) => track.clips);
  if (!selection) return keyTimes(clips.flatMap((clip) => keyframeTracks(clip, library)));
  const clip = clips.find((each) => each.id === selection.clip);
  return clip ? keyTimes(tracksOf(keyframeTracks(clip, library), selection)) : [];
};

export type KeyMarker = { frame: number; segment: KeySegment | undefined };

/** One mark per frame that holds a key; where tracks meet, the mark shows the move that follows. */
export const keyMarkers = (tracks: readonly KeyframeTrack[]): KeyMarker[] => {
  const byFrameMap = new Map<number, KeySegment | undefined>();
  for (const key of tracks.flatMap((track) => track.keys)) {
    if (byFrameMap.get(key.frame) === undefined) byFrameMap.set(key.frame, key.segment);
  }
  return [...byFrameMap]
    .map(([frame, segment]) => ({ frame, segment }))
    .sort((a, b) => a.frame - b.frame);
};
