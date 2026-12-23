import {
  isColor,
  isPoint,
  LIST_ITEM,
  type ListItem,
  TEXT_LAYER_KIND,
  TEXT_LAYER_KINDS,
  type TextLayer,
  type TextLayerKind,
} from "clavid-engine/timeline";
import { humanize } from "./glossary";
import { FIELD, type FieldValue, type SettingField } from "./setting-field";

/** One field of a list item; `key` is undefined when the field is the whole item. */
export type ItemPart = { key: string | undefined; label: string; field: SettingField };

const SHADE = "#00000080";
const NEW_ITEM_TEXT = "New item";
const NEW_LENGTH_PX = 10;

const LAYER_LABELS = {
  fill: "Colour",
  outline: "Outline",
  shadow: "Shadow",
  box: "Box",
} as const satisfies Record<TextLayerKind, string>;

const LAYER_STARTS = {
  fill: { kind: "fill", color: "#000000", x: 4, y: 4 },
  outline: { kind: "outline", color: "#000000", width: 4 },
  shadow: { kind: "shadow", color: SHADE, x: 0, y: 6, blur: 12 },
  box: { kind: "box", color: "#000000", padding: 12, radius: 8 },
} as const satisfies Record<TextLayerKind, TextLayer>;

const LAYER_LENGTHS = {
  fill: ["x", "y"],
  outline: ["width"],
  shadow: ["x", "y", "blur"],
  box: ["padding", "radius"],
} as const satisfies Record<TextLayerKind, readonly (keyof TextLayer)[]>;

const LENGTH_LABELS: Readonly<Record<string, string>> = {
  x: "Across",
  y: "Down",
  blur: "Blur",
  width: "Width",
  padding: "Space inside",
  radius: "Round corners",
};
const NEVER_BELOW_ZERO: readonly string[] = ["blur", "width", "padding", "radius"];

export const ITEM_WORDS = {
  number: "length",
  point: "point",
  shadow: "shadow",
  "text-layer": "layer",
  entry: "item",
} as const satisfies Record<ListItem, string>;

export const FEWEST_ITEMS = {
  number: 0,
  point: 2,
  shadow: 0,
  "text-layer": 0,
  entry: 0,
} as const satisfies Record<ListItem, number>;

type Record_ = Readonly<Record<string, unknown>>;
const isRecord = (value: unknown): value is Record_ => typeof value === "object" && value !== null;

const lengthPart = (item: Record_, key: string): ItemPart => ({
  key,
  label: LENGTH_LABELS[key] ?? humanize(key),
  field: {
    kind: FIELD.number,
    value: typeof item[key] === "number" ? item[key] : 0,
    suffix: "px",
    min: NEVER_BELOW_ZERO.includes(key) ? 0 : undefined,
  },
});

const colourPart = (item: Record_): ItemPart => ({
  key: "color",
  label: "Colour",
  field: { kind: FIELD.colour, value: isColor(item.color) ? item.color : "#000000" },
});

const layerKindOf = (item: Record_) =>
  TEXT_LAYER_KINDS.find((kind) => kind === item.kind) ?? TEXT_LAYER_KIND.fill;

const layerParts = (item: Record_): ItemPart[] => {
  const kind = layerKindOf(item);
  const choices = TEXT_LAYER_KINDS.map((value) => ({ value, label: LAYER_LABELS[value] }));
  return [
    { key: "kind", label: "Kind", field: { kind: FIELD.choice, value: kind, choices } },
    colourPart(item),
    ...LAYER_LENGTHS[kind].map((key) => lengthPart(item, key)),
  ];
};

const scalarField = (value: unknown): SettingField | undefined => {
  if (typeof value === "number") return { kind: FIELD.number, value, suffix: "" };
  return typeof value === "string" ? { kind: FIELD.text, value } : undefined;
};

const entryParts = (value: unknown): ItemPart[] => {
  const whole = scalarField(value);
  if (whole) return [{ key: undefined, label: "Value", field: whole }];
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([key, part]) => {
    const field = scalarField(part);
    return field ? [{ key, label: humanize(key), field }] : [];
  });
};

/** The fields one item of a list is changed with. */
export const itemParts = (item: ListItem, value: unknown): ItemPart[] => {
  switch (item) {
    case LIST_ITEM.number: {
      const length = typeof value === "number" ? value : 0;
      const field = { kind: FIELD.number, value: length, suffix: "px", min: 0 };
      return [{ key: undefined, label: "Length", field }];
    }
    case LIST_ITEM.point: {
      const point = isPoint(value) ? value : { x: 0, y: 0 };
      const field = { kind: FIELD.point, value: point, percent: true };
      return [{ key: undefined, label: "Place", field }];
    }
    case LIST_ITEM.shadow: {
      const shadow = isRecord(value) ? value : {};
      return [colourPart(shadow), ...["x", "y", "blur"].map((key) => lengthPart(shadow, key))];
    }
    case LIST_ITEM["text-layer"]:
      return layerParts(isRecord(value) ? value : {});
    case LIST_ITEM.entry:
      return entryParts(value);
  }
};

/** The item with one field changed; a text layer of another kind also gets what that kind needs. */
export const withPart = (item: ListItem, value: unknown, part: ItemPart, next: FieldValue) => {
  if (part.key === undefined || !isRecord(value)) return next;
  const changed = { ...value, [part.key]: next };
  if (item !== LIST_ITEM["text-layer"] || part.key !== "kind") return changed;
  return { ...LAYER_STARTS[layerKindOf(changed)], ...changed };
};

/** A new item to add at the end: like the last one where that helps, or a plain start. */
export const newItem = (item: ListItem, list: readonly unknown[]): unknown => {
  switch (item) {
    case LIST_ITEM.number:
      return list.at(-1) ?? NEW_LENGTH_PX;
    case LIST_ITEM.point:
      return { x: 0.5, y: 0.5 };
    case LIST_ITEM.shadow:
      return { x: 0, y: 8, blur: 16, color: SHADE };
    case LIST_ITEM["text-layer"]:
      return LAYER_STARTS.outline;
    case LIST_ITEM.entry:
      return list.at(-1) ?? NEW_ITEM_TEXT;
  }
};
