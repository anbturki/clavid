import { DEFAULT_EASING, EASINGS, type Easing } from "clavid-engine/timeline";
import { humanize } from "./glossary";
import { KEYFRAME_SOURCE, type KeyEasing, type KeyframeSource } from "./keyframes";
import type { Choice } from "./setting-field";

const CLIP_WORDS = {
  linear: "Steady",
  in: "Starts slowly",
  out: "Ends slowly",
  inOut: "Starts and ends slowly",
} as const satisfies Record<Easing, string>;

const STEADY = "linear";
const LAYER_WORDS: Readonly<Record<string, string>> = {
  [STEADY]: "Steady",
  easeInCubic: "Starts slowly",
  easeOutCubic: "Ends slowly",
  easeInOutCubic: "Starts and ends slowly",
  easeOutBack: "Goes past, then back",
  spring: "Springs",
  easeOutBounce: "Bounces",
  stepEnd: "Holds, then jumps",
};

const OWN_CURVE = "own-curve";

const isClipEasing = (name: string): name is Easing => EASINGS.some((each) => each === name);

export const easingLabel = (source: KeyframeSource, name: string) => {
  if (source === KEYFRAME_SOURCE.clip && isClipEasing(name)) return CLIP_WORDS[name];
  return LAYER_WORDS[name] ?? humanize(name);
};

/** The ways a value can move between two keys, with the one in use listed even when it is a rare one. */
export const easingChoices = (source: KeyframeSource, easing: KeyEasing) => {
  const choice = (value: string): Choice => ({ value, label: easingLabel(source, value) });
  if (source === KEYFRAME_SOURCE.clip) {
    const value = typeof easing === "string" ? easing : DEFAULT_EASING;
    return { value, choices: EASINGS.map(choice) };
  }
  const known = Object.keys(LAYER_WORDS).map(choice);
  if (typeof easing === "object")
    return { value: OWN_CURVE, choices: [...known, { value: OWN_CURVE, label: "Its own curve" }] };
  const value = easing ?? STEADY;
  const choices = value in LAYER_WORDS ? known : [...known, choice(value)];
  return { value, choices };
};

/** Whether picking this choice changes anything: a curve written by an agent cannot be picked again. */
export const isPickable = (value: string) => value !== OWN_CURVE;
