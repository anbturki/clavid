import {
  allowed,
  FORMAT,
  isColor,
  isGradient,
  isPoint,
  isThemeToken,
  LIST_ITEM,
  type ListItem,
  type Paint,
  type PropertyDefinition,
  TEXT_TARGET,
  VALUE_TYPE,
} from "clavid-engine/timeline";
import { choiceLabel, isFraction, unitSuffix } from "./element-values";

const FONT_TARGET = "font-family";

export type Choice = { value: string; label: string };
type Limits = { min?: number; max?: number };

/** The control a person changes a setting with; `percent` shows 0.5 as 50. */
export const FIELD_KINDS = [
  "number",
  "slider",
  "text",
  "colour",
  "choice",
  "toggle",
  "point",
  "paint",
  "list",
  "look",
  "font",
] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];
export const FIELD: { readonly [K in FieldKind]: K } = {
  number: "number",
  slider: "slider",
  text: "text",
  colour: "colour",
  choice: "choice",
  toggle: "toggle",
  point: "point",
  paint: "paint",
  list: "list",
  look: "look",
  font: "font",
};

/** A colour or font taken from the video's look. */
export type LookValue = { token: string };

export type SettingField =
  | ({ kind: typeof FIELD.number; value: number; suffix: string } & Limits)
  | { kind: typeof FIELD.slider; value: number; max: number }
  | { kind: typeof FIELD.text; value: string }
  | { kind: typeof FIELD.colour; value: string }
  | { kind: typeof FIELD.choice; value: string; choices: readonly Choice[] }
  | { kind: typeof FIELD.toggle; value: boolean }
  | { kind: typeof FIELD.point; value: { x: number; y: number }; percent: boolean }
  | { kind: typeof FIELD.paint; value: Paint }
  | { kind: typeof FIELD.look; value: LookValue }
  | { kind: typeof FIELD.font; value: LookValue | string }
  | { kind: typeof FIELD.list; item: ListItem; value: readonly unknown[] };

export type FieldValue = SettingField["value"];

const numberField = (value: number, def: PropertyDefinition): SettingField => {
  if (isFraction(def)) return { kind: FIELD.slider, value, max: 1 };
  const { min, max } = def.range ?? {};
  return { kind: FIELD.number, value, min, max, suffix: unitSuffix(def) };
};

const choiceField = (value: string, def: PropertyDefinition): SettingField => ({
  kind: FIELD.choice,
  value,
  choices: (def.range?.options ?? []).map((option) => ({
    value: option,
    label: choiceLabel(option, def),
  })),
});

const isPercentPoint = (def: PropertyDefinition) => {
  const { format } = allowed(def.target);
  return format === FORMAT["fraction-point"] || format === FORMAT["scale-point"];
};

/** How a person can change this value by hand; undefined when only an agent can (drawn outlines). */
export const settingField = (
  value: unknown,
  def: PropertyDefinition | undefined,
): SettingField | undefined => {
  if (!def) return undefined;
  if (def.target === FONT_TARGET && (isThemeToken(value) || typeof value === "string"))
    return { kind: FIELD.font, value };
  if (isThemeToken(value)) {
    const isColour = def.type === VALUE_TYPE.color || def.type === VALUE_TYPE.paint;
    return isColour ? { kind: FIELD.look, value } : undefined;
  }
  if (typeof value === "number" && def.type === VALUE_TYPE.number) return numberField(value, def);
  if (typeof value === "boolean" && def.type === VALUE_TYPE.toggle)
    return { kind: FIELD.toggle, value };
  if (isPoint(value) && def.type === VALUE_TYPE.point)
    return { kind: FIELD.point, value, percent: isPercentPoint(def) };
  if (def.type === VALUE_TYPE.paint && (isColor(value) || isGradient(value)))
    return { kind: FIELD.paint, value };
  if (def.type === VALUE_TYPE.list && Array.isArray(value))
    return { kind: FIELD.list, item: def.item ?? LIST_ITEM.number, value };
  if (typeof value !== "string") return undefined;
  switch (def.type) {
    case VALUE_TYPE.choice:
      return choiceField(value, def);
    case VALUE_TYPE.text:
      return def.target === TEXT_TARGET ? { kind: FIELD.text, value } : undefined;
    case VALUE_TYPE.color:
      return isColor(value) ? { kind: FIELD.colour, value } : undefined;
    default:
      return undefined;
  }
};
