import {
  ANIMATABLE,
  AUDIO_ANIMATABLE,
  CLIP_KIND,
  type Clip,
  type Element,
  findProperty,
  type OpCall,
  PLATFORM_CATALOGUE,
} from "clavid-engine/timeline";
import { elementRows } from "./element-rows";
import { type ClipProperty, clipPropertyLabel } from "./keyframe-labels";
import { settingField } from "./setting-field";

/** A setting that does not move yet and could; `value` is what it holds now. */
export type StillSetting = { name: string; label: string; value: unknown };

type Size = { width: number; height: number };

const clipValue = (clip: Clip, property: ClipProperty, canvas: Size) => {
  if (property === "volume") return "volume" in clip ? (clip.volume ?? 1) : 1;
  if (clip.kind === CLIP_KIND.audio) return 0;
  switch (property) {
    case "scale":
    case "opacity":
      return clip[property] ?? 1;
    case "rotation":
      return clip.rotation ?? 0;
    default:
      return { x: 0, y: 0, width: canvas.width, height: canvas.height, ...clip.box }[property];
  }
};

const clipProperties = (clip: Clip): readonly ClipProperty[] => {
  switch (clip.kind) {
    case CLIP_KIND.audio:
      return AUDIO_ANIMATABLE;
    case CLIP_KIND.subtitle:
      return [];
    default:
      return ANIMATABLE.filter((name) => name !== "volume");
  }
};

const clipStill = (clip: Clip, canvas: Size): StillSetting[] => {
  const moving = clip.kind === CLIP_KIND.subtitle ? {} : (clip.keyframes ?? {});
  return clipProperties(clip)
    .filter((name) => !(name in moving))
    .map((name) => ({
      name,
      label: clipPropertyLabel(name),
      value: clipValue(clip, name, canvas),
    }));
};

const elementStill = (element: Element): StillSetting[] =>
  PLATFORM_CATALOGUE.properties.flatMap((each) => {
    const def = findProperty(PLATFORM_CATALOGUE, each.name, element.primitive, element.geometry);
    if (def !== each || !def.animatable || element.keyframes?.[def.name]) return [];
    const value = element.props[def.name] ?? def.default;
    if (!settingField(value, def)) return [];
    return [{ name: def.name, label: def.label, value }];
  });

/** What could start moving on this clip, or on one of its layers. */
export const stillSettings = (clip: Clip, elementId: string | undefined, canvas: Size) => {
  if (elementId === undefined) return clipStill(clip, canvas);
  if (clip.kind !== CLIP_KIND.composition) return [];
  const row = elementRows(clip).find((r) => r.element.id === elementId);
  return row ? elementStill(row.element) : [];
};

/** Gives the setting its first key, at `frame` frames into its clip or layer. */
export const startMoving = (
  clip: Clip,
  elementId: string | undefined,
  { name, value }: StillSetting,
  frame: number,
): OpCall => {
  const keys = [{ frame, value }];
  if (elementId !== undefined)
    return {
      op: "update_element",
      input: { clipId: clip.id, elementId, keyframes: { [name]: keys } },
    };
  const keyframes = clip.kind === CLIP_KIND.subtitle ? {} : clip.keyframes;
  return {
    op: "update_clip",
    input: { clipId: clip.id, set: { keyframes: { ...keyframes, [name]: keys } } },
  };
};
