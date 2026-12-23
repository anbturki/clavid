import {
  allowed,
  type Catalogue,
  type Element,
  FORMAT,
  findProperty,
  GEOMETRY_LABELS,
  isColor,
  isGradient,
  isPoint,
  isThemeToken,
  LIST_ITEM,
  LOOP_MODE,
  type LoopMode,
  PRIMITIVE_LABELS,
  type PropertyDefinition,
  type Target,
  VALUE_TYPE,
} from "clavid-engine/timeline";
import { humanize } from "./glossary";
import { type SettingField, settingField } from "./setting-field";

/** A setting's value as a person reads it: words, plus the colours it uses. */
export type ShownValue = { text: string; swatches: readonly string[] };
/** `field` is there when a person can change the setting by hand; a setting that moves over time has `motion` instead. */
export type ShownSetting = {
  name: string;
  label: string;
  value: ShownValue;
  motion?: string;
  field?: SettingField;
};
export type SettingGroup = { label: string; settings: readonly ShownSetting[] };

const UNITS = ["px", "deg"] as const;
type Unit = (typeof UNITS)[number];
const UNIT = { px: "px", deg: "deg" } as const satisfies { readonly [K in Unit]: K };
const UNIT_SUFFIX = { px: " px", deg: "°" } as const satisfies Record<Unit, string>;

const TRANSPARENT = "transparent";
const OTHER_SETTINGS = "Other settings";
const OTHER_GROUP = "";

const NUMBER = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const WHOLE = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

const CHOICE_WORDS: Partial<Record<Target, Record<string, string>>> = {
  "justify-content": { "flex-start": "Top", center: "Middle", "flex-end": "Bottom" },
};
const KEYWORD_WORDS: Record<string, string> = {
  "flex-start": "Start",
  "flex-end": "End",
  ltr: "Left to right",
  rtl: "Right to left",
  nowrap: "No wrap",
  nonzero: "Fill everything",
  evenodd: "Leave holes where parts overlap",
  "tabular-nums": "Same width",
  "proportional-nums": "Natural width",
};

const LOOP_WORDS = {
  none: "",
  loop: ", then starts over",
  "ping-pong": ", then plays back and forth",
} as const satisfies Record<LoopMode, string>;

const plain = (text: string, swatches: readonly string[] = []): ShownValue => ({ text, swatches });

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const quoted = (text: string) => `“${text}”`;

const unitOf = (def: PropertyDefinition | undefined): Unit | undefined => {
  if (!def) return undefined;
  const format = allowed(def.target).format;
  if (format === FORMAT.px) return UNIT.px;
  if (format === FORMAT.deg) return UNIT.deg;
  if (/\bin pixels\b/i.test(def.help ?? "")) return UNIT.px;
  if (/\bin degrees\b/i.test(def.help ?? "")) return UNIT.deg;
  return undefined;
};

export const isFraction = (def: PropertyDefinition | undefined) =>
  def?.range?.min === 0 && def.range.max === 1;

export const unitSuffix = (def: PropertyDefinition) => {
  const unit = unitOf(def);
  return unit ? UNIT_SUFFIX[unit].trim() : "";
};

const withUnit = (n: number, unit: Unit | undefined) => {
  const suffix = unit ? UNIT_SUFFIX[unit] : "";
  return `${NUMBER.format(n)}${suffix}`;
};

const percent = (n: number) => `${WHOLE.format(n * 100)}%`;

const showNumber = (n: number, def: PropertyDefinition | undefined) => {
  if (isFraction(def)) return percent(n);
  return withUnit(n, unitOf(def));
};

const showPoint = (point: { x: number; y: number }, def: PropertyDefinition | undefined) => {
  const format = def && allowed(def.target).format;
  if (format === FORMAT["fraction-point"])
    return `${percent(point.x)} across, ${percent(point.y)} down`;
  if (format === FORMAT["scale-point"]) return `${percent(point.x)} wide, ${percent(point.y)} tall`;
  const unit = unitOf(def);
  if (unit) return `${withUnit(point.x, unit)} across, ${withUnit(point.y, unit)} down`;
  return `x ${NUMBER.format(point.x)}, y ${NUMBER.format(point.y)}`;
};

export const choiceLabel = (value: string, def: PropertyDefinition) =>
  CHOICE_WORDS[def.target]?.[value] ?? KEYWORD_WORDS[value] ?? humanize(value);

const colourOf = (item: unknown): string[] => {
  if (typeof item !== "object" || item === null || !("color" in item)) return [];
  return typeof item.color === "string" ? [item.color] : [];
};

const kindOf = (item: unknown) => {
  if (typeof item !== "object" || item === null || !("kind" in item)) return undefined;
  return typeof item.kind === "string" ? item.kind : undefined;
};

const showList = (list: readonly unknown[], def: PropertyDefinition | undefined): ShownValue => {
  if (list.length === 0) return plain("None");
  const swatches = list.flatMap(colourOf);
  switch (def?.item) {
    case LIST_ITEM.number: {
      const numbers = list.filter((n): n is number => typeof n === "number").map(NUMBER.format);
      const unit = unitOf(def);
      return plain(`${numbers.join(", ")}${unit ? UNIT_SUFFIX[unit] : ""}`);
    }
    case LIST_ITEM.point:
      return plain(count(list.length, "point", "points"));
    case LIST_ITEM.entry:
      return plain(count(list.length, "item", "items"));
    case LIST_ITEM.shadow:
      return plain(count(list.length, "shadow", "shadows"), swatches);
    case LIST_ITEM["text-layer"]: {
      const kinds = list.map((item) => kindOf(item) ?? "layer").join(", ");
      return plain(humanize(kinds), swatches);
    }
    case undefined:
      return plain(count(list.length, "item", "items"), swatches);
  }
};

const showText = (text: string, def: PropertyDefinition | undefined) => {
  if (!def) return quoted(text);
  switch (def.target) {
    case "d":
      return "A drawn outline";
    case "font-family":
    case "src":
      return text;
    default:
      return text === "" ? "Empty" : quoted(text);
  }
};

const showString = (value: string, def: PropertyDefinition | undefined): ShownValue => {
  const type = def?.type;
  if (type === VALUE_TYPE.choice && def) return plain(choiceLabel(value, def));
  const colourType = type === VALUE_TYPE.color || type === VALUE_TYPE.paint;
  if (value === TRANSPARENT) return plain("See-through");
  if (colourType || (!def && isColor(value))) return plain(value, [value]);
  return plain(showText(value, def));
};

const showGradient = (value: {
  gradient: string;
  angle?: number;
  stops: readonly { color: string }[];
}) => {
  const angle = value.angle === undefined ? "" : `, ${withUnit(value.angle, UNIT.deg)}`;
  return plain(
    `${humanize(value.gradient)} gradient${angle}`,
    value.stops.map((s) => s.color),
  );
};

/** One property value in plain words, read through its catalogue definition when there is one. */
export const showValue = (value: unknown, def?: PropertyDefinition): ShownValue => {
  if (isThemeToken(value)) return plain(`From the theme: ${humanize(value.token).toLowerCase()}`);
  if (typeof value === "boolean") return plain(value ? "On" : "Off");
  if (typeof value === "number") return plain(showNumber(value, def));
  if (typeof value === "string") return showString(value, def);
  if (Array.isArray(value)) return showList(value, def);
  if (isGradient(value)) return showGradient(value);
  if (isPoint(value)) return plain(showPoint(value, def));
  if (typeof value === "object" && value !== null)
    return plain(count(Object.keys(value).length, "setting", "settings"));
  return plain("Not set");
};

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Shape (ellipse or circle)", "Text", "Picture or video". */
export const elementKindLabel = (element: Pick<Element, "primitive" | "geometry">) => {
  const kind = capitalise(PRIMITIVE_LABELS[element.primitive]);
  if (!element.geometry) return kind;
  return `${kind} (${GEOMETRY_LABELS[element.geometry]})`;
};

const motionOf = (element: Element, name: string, def: PropertyDefinition | undefined) => {
  const keys = element.keyframes?.[name];
  if (!keys?.length) return undefined;
  const first = showValue(keys[0].value, def).text;
  const last = showValue(keys[keys.length - 1].value, def).text;
  const loop = LOOP_WORDS[element.loops?.[name] ?? LOOP_MODE.none];
  return `Changes over time, from ${first} to ${last}${loop}`;
};

type Placed = { setting: ShownSetting; group: string; order: number };

const place = (element: Element, catalogue: Catalogue, name: string, index: number): Placed => {
  const def = findProperty(catalogue, name, element.primitive, element.geometry);
  const set = element.props[name];
  const value = set === undefined ? element.keyframes?.[name]?.[0]?.value : set;
  const motion = motionOf(element, name, def);
  const known = def ? catalogue.properties.indexOf(def) : -1;
  return {
    setting: {
      name,
      label: def?.label ?? humanize(name),
      value: showValue(value, def),
      motion,
      field: motion === undefined ? settingField(value, def) : undefined,
    },
    group: def?.group ?? OTHER_GROUP,
    order: known >= 0 ? known : catalogue.properties.length + index,
  };
};

const groupRank = (catalogue: Catalogue, group: string) => {
  const rank = catalogue.groups.findIndex((g) => g.name === group);
  return rank >= 0 ? rank : catalogue.groups.length;
};

const groupLabel = (catalogue: Catalogue, group: string) => {
  if (group === OTHER_GROUP) return OTHER_SETTINGS;
  return catalogue.groups.find((g) => g.name === group)?.label ?? humanize(group);
};

/** Every setting an element has, by the catalogue's groups and plain labels; animated ones say how they change. */
export const elementSettings = (element: Element, catalogue: Catalogue): SettingGroup[] => {
  const names = [
    ...new Set([...Object.keys(element.props), ...Object.keys(element.keyframes ?? {})]),
  ];
  const placed = names
    .map((name, i) => place(element, catalogue, name, i))
    .sort((a, b) => a.order - b.order);
  const groups = [...new Set(placed.map((p) => p.group))].sort(
    (a, b) => groupRank(catalogue, a) - groupRank(catalogue, b),
  );
  return groups.map((group) => ({
    label: groupLabel(catalogue, group),
    settings: placed.filter((p) => p.group === group).map((p) => p.setting),
  }));
};
