import { CLIP_KIND, type Clip, isColor, LIST_ITEM } from "clavid-engine/timeline";
import { type ClipProperty, definitionOf, isClipProperty } from "./keyframe-labels";
import { KEYFRAME_SOURCE, type KeyframeTrack } from "./keyframes";
import { FIELD, type SettingField, settingField } from "./setting-field";

const SMALLEST_SCALE = 0.01;
const LOUDEST = 2;

const clipField = (property: ClipProperty, value: number): SettingField => {
  switch (property) {
    case "opacity":
      return { kind: FIELD.slider, value, max: 1 };
    case "volume":
      return { kind: FIELD.slider, value, max: LOUDEST };
    case "scale":
      return { kind: FIELD.number, value, suffix: "×", min: SMALLEST_SCALE };
    case "rotation":
      return { kind: FIELD.number, value, suffix: "°" };
    case "width":
    case "height":
      return { kind: FIELD.number, value, suffix: "px", min: 1 };
    default:
      return { kind: FIELD.number, value, suffix: "px" };
  }
};

/** A composition's own value, by the kind it was given. */
const variableField = (track: KeyframeTrack, clip: Clip, value: unknown) => {
  const variable = clip.kind === CLIP_KIND.composition ? clip.vars?.[track.property] : undefined;
  switch (variable?.type) {
    case "number":
      return typeof value === "number"
        ? ({ kind: FIELD.number, value, suffix: "" } satisfies SettingField)
        : undefined;
    case "text":
      return typeof value === "string"
        ? ({ kind: FIELD.text, value } satisfies SettingField)
        : undefined;
    case "color":
      return isColor(value) ? ({ kind: FIELD.colour, value } satisfies SettingField) : undefined;
    case "list":
      return Array.isArray(value)
        ? ({ kind: FIELD.list, item: LIST_ITEM.entry, value } satisfies SettingField)
        : undefined;
    default:
      return undefined;
  }
};

/** The control that changes a track's value; undefined when only an agent can. */
export const trackField = (
  track: KeyframeTrack,
  clip: Clip,
  value: unknown,
): SettingField | undefined => {
  switch (track.source) {
    case KEYFRAME_SOURCE.clip:
      return isClipProperty(track.property) && typeof value === "number"
        ? clipField(track.property, value)
        : undefined;
    case KEYFRAME_SOURCE.var:
      return variableField(track, clip, value);
    default:
      return settingField(value, definitionOf(track, clip));
  }
};
