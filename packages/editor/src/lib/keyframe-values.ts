import { valueAt as motionValueAt } from "clavid-engine/motion";
import {
  CLIP_KIND,
  type Clip,
  valueAt as clipValueAt,
  type EasingLibrary,
  findProperty,
  INTERPOLATION_OF,
  type Interpolation,
  PLATFORM_CATALOGUE,
  VAR_INTERPOLATION,
} from "clavid-engine/timeline";
import { elementRows } from "./element-rows";
import { KEYFRAME_SOURCE, type KeyframeTrack } from "./keyframes";

/** A setting the catalogue does not know jumps from key to key, as the renderer treats it. */
const UNKNOWN_INTERPOLATION: Interpolation = "step";

const keep = (value: unknown) => value;

const interpolationOf = (track: KeyframeTrack, clip: Clip): Interpolation => {
  if (clip.kind !== CLIP_KIND.composition) return UNKNOWN_INTERPOLATION;
  if (track.source === KEYFRAME_SOURCE.var) {
    const variable = clip.vars?.[track.property];
    return variable ? VAR_INTERPOLATION[variable.type] : UNKNOWN_INTERPOLATION;
  }
  const element = elementRows(clip).find((row) => row.element.id === track.element)?.element;
  const def =
    element &&
    findProperty(PLATFORM_CATALOGUE, track.property, element.primitive, element.geometry);
  return def ? INTERPOLATION_OF[def.type] : UNKNOWN_INTERPOLATION;
};

export type TrackContext = { clip: Clip; library: EasingLibrary };

/** A track's value at an absolute frame, through the engine's own keyframe maths (theme tokens stay as tokens). */
export const trackValueAt = (track: KeyframeTrack, frame: number, context: TrackContext) => {
  const local = frame - track.origin;
  if (track.source === KEYFRAME_SOURCE.clip) return clipValueAt(track.stored, local);
  return motionValueAt(track.stored, local, {
    interpolation: interpolationOf(track, context.clip),
    loop: track.loop,
    easings: context.library,
    resolve: keep,
  });
};
