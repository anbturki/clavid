import {
  CLIP_KIND,
  type Clip,
  EASINGS,
  type EasingRef,
  type Keyframe,
  type LoopMode,
  type OpCall,
} from "clavid-engine/timeline";
import { elementRows } from "./element-rows";
import { KEYFRAME_SOURCE, type KeyEasing, type KeyframeTrack } from "./keyframes";

/** A key as stored: its frame counts from the start of its clip or layer. */
type Key = { frame: number; value: unknown; easing?: KeyEasing };
type Size = { width: number; height: number };

const storedKeys = (track: KeyframeTrack): Key[] =>
  track.keys.map((key) => ({
    frame: key.frame - track.origin,
    value: key.value,
    easing: key.easing,
  }));

const without = <T>(record: Readonly<Record<string, T>> | undefined, name: string) =>
  Object.fromEntries(Object.entries(record ?? {}).filter(([key]) => key !== name));

const setClip = (clip: Clip, set: Record<string, unknown>): OpCall => ({
  op: "update_clip",
  input: { clipId: clip.id, set },
});

const clipKeyframes = (clip: Clip) => (clip.kind === CLIP_KIND.subtitle ? {} : clip.keyframes);

const updateElement = (track: KeyframeTrack, input: Record<string, unknown>): OpCall => ({
  op: "update_element",
  input: { clipId: track.clip, elementId: track.element, ...input },
});

const unitsOf = (track: KeyframeTrack, clip: Clip) =>
  clip.kind === CLIP_KIND.composition
    ? elementRows(clip).find((row) => row.element.id === track.element)?.element.units
    : undefined;

const variableOf = (track: KeyframeTrack, clip: Clip) =>
  clip.kind === CLIP_KIND.composition ? clip.vars?.[track.property] : undefined;

const setVariable = (track: KeyframeTrack, clip: Clip, change: Record<string, unknown>) => {
  const vars = clip.kind === CLIP_KIND.composition ? clip.vars : undefined;
  const variable = { ...variableOf(track, clip), ...change };
  return setClip(clip, { vars: { ...vars, [track.property]: variable } });
};

/** Writes a track's keys back to where the video stores them. */
const writeKeys = (track: KeyframeTrack, clip: Clip, keys: readonly Key[]): OpCall => {
  const { property } = track;
  switch (track.source) {
    case KEYFRAME_SOURCE.clip:
      return setClip(clip, { keyframes: { ...clipKeyframes(clip), [property]: keys } });
    case KEYFRAME_SOURCE.element:
      return updateElement(track, { keyframes: { [property]: keys } });
    case KEYFRAME_SOURCE.units: {
      const units = unitsOf(track, clip);
      return updateElement(track, {
        units: { ...units, keyframes: { ...units?.keyframes, [property]: keys } },
      });
    }
    case KEYFRAME_SOURCE.var:
      return setVariable(track, clip, { keyframes: keys });
  }
};

const BOX_SIDES: readonly string[] = ["x", "y", "width", "height"];

/** A clip's setting as one value that stays the same. */
const stillClip = (clip: Clip, property: string, value: unknown, canvas: Size) => {
  if (!BOX_SIDES.includes(property)) return { [property]: value };
  const box = clip.kind === CLIP_KIND.audio ? undefined : clip.box;
  const whole = { x: 0, y: 0, width: canvas.width, height: canvas.height };
  return { box: { ...whole, ...box, [property]: value } };
};

/** Removes every key; the setting keeps `value` from then on. */
export const stopMoving = (
  track: KeyframeTrack,
  clip: Clip,
  value: unknown,
  canvas: Size,
): OpCall => {
  const { property } = track;
  switch (track.source) {
    case KEYFRAME_SOURCE.clip:
      return setClip(clip, {
        ...stillClip(clip, property, value, canvas),
        keyframes: without(clipKeyframes(clip), property),
      });
    case KEYFRAME_SOURCE.element:
      return updateElement(track, {
        props: { [property]: value },
        keyframes: { [property]: null },
        loops: { [property]: null },
      });
    case KEYFRAME_SOURCE.units: {
      const units = unitsOf(track, clip);
      const keyframes = without(units?.keyframes, property);
      const left = Object.keys(keyframes).length > 0;
      const next = { ...units, keyframes, loops: without(units?.loops, property) };
      return updateElement(track, { units: left ? next : null });
    }
    case KEYFRAME_SOURCE.var: {
      const { keyframes: _keys, loop: _loop, ...variable } = variableOf(track, clip) ?? {};
      const vars = clip.kind === CLIP_KIND.composition ? clip.vars : undefined;
      return setClip(clip, { vars: { ...vars, [property]: { ...variable, value } } });
    }
  }
};

/** Sets the value at an absolute frame: changes the key there, or adds one that moves like the stretch it lands in. */
export const setKeyAt = (
  track: KeyframeTrack,
  clip: Clip,
  frame: number,
  value: unknown,
): OpCall => {
  const local = frame - track.origin;
  const keys = storedKeys(track);
  if (keys.some((key) => key.frame === local)) {
    const changed = keys.map((key) => (key.frame === local ? { ...key, value } : key));
    return writeKeys(track, clip, changed);
  }
  const before = keys.filter((key) => key.frame < local);
  const after = keys.filter((key) => key.frame > local);
  const alike = track.source === KEYFRAME_SOURCE.clip ? after[0] : before.at(-1);
  const added = { frame: local, value, easing: alike?.easing };
  return writeKeys(track, clip, [...before, added, ...after]);
};

/** Where the key at `index` can go, in absolute frames: between its neighbours. */
export const keyRoom = (track: KeyframeTrack, index: number, end: number) => {
  const before = track.keys[index - 1];
  const after = track.keys[index + 1];
  return {
    min: before ? before.frame + 1 : track.origin,
    max: after ? after.frame - 1 : Math.max(end, track.keys[index]?.frame ?? end),
  };
};

export const moveKey = (track: KeyframeTrack, clip: Clip, index: number, frame: number) => {
  const keys = storedKeys(track);
  const moved = keys.map((key, i) => (i === index ? { ...key, frame: frame - track.origin } : key));
  return writeKeys(track, clip, moved);
};

/** Without its only key a setting stops moving, so the last one goes through `stopMoving`. */
export const removeKey = (track: KeyframeTrack, clip: Clip, index: number, canvas: Size) => {
  const keys = storedKeys(track);
  if (keys.length === 1) return stopMoving(track, clip, keys[0]?.value, canvas);
  return writeKeys(
    track,
    clip,
    keys.filter((_, i) => i !== index),
  );
};

/** The key that stores how the value moves from `index` to the next: a clip keeps it on the later key. */
const easingKey = (track: KeyframeTrack, index: number) =>
  track.source === KEYFRAME_SOURCE.clip ? index + 1 : index;

export const easingAfter = (track: KeyframeTrack, index: number) =>
  track.keys[easingKey(track, index)]?.easing;

const isClipEasing = (easing: EasingRef): easing is NonNullable<Keyframe["easing"]> =>
  EASINGS.some((name) => name === easing);

export const setEasing = (track: KeyframeTrack, clip: Clip, index: number, easing: string) => {
  if (track.source === KEYFRAME_SOURCE.clip && !isClipEasing(easing)) return undefined;
  const at = easingKey(track, index);
  const keys = storedKeys(track);
  return writeKeys(
    track,
    clip,
    keys.map((key, i) => (i === at ? { ...key, easing } : key)),
  );
};

/** What the setting does after its last key. */
export const setLoop = (track: KeyframeTrack, clip: Clip, loop: LoopMode): OpCall | undefined => {
  const { property } = track;
  switch (track.source) {
    case KEYFRAME_SOURCE.clip:
      return undefined;
    case KEYFRAME_SOURCE.element:
      return updateElement(track, { loops: { [property]: loop } });
    case KEYFRAME_SOURCE.units: {
      const units = unitsOf(track, clip);
      return updateElement(track, {
        units: { ...units, loops: { ...units?.loops, [property]: loop } },
      });
    }
    case KEYFRAME_SOURCE.var:
      return setVariable(track, clip, { loop });
  }
};
