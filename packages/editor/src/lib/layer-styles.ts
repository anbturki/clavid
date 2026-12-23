import {
  applyStyleAsset,
  CLIP_KIND,
  type Element,
  type OpCall,
  PRESET_PHASE,
  PRESET_UNIT,
  STYLE_ASSET_KIND,
  type StyleAsset,
  styleAssetSchema,
  type Timeline,
} from "clavid-engine/timeline";
import type { SavedLook } from "./api";
import { elementRows, type TimelineSelection } from "./element-rows";
import { humanize } from "./glossary";

export const LAYER_STYLES = [
  { kind: STYLE_ASSET_KIND.animation_preset, title: "Animations" },
  { kind: STYLE_ASSET_KIND.text_effect, title: "Text effects" },
  { kind: STYLE_ASSET_KIND.font, title: "Saved fonts" },
  { kind: STYLE_ASSET_KIND.icon, title: "Saved icons" },
] as const;

/** `duration` is how long the layer shows, so a fade out knows where it ends. */
export type PickedLayer = { clipId: string; element: Element; duration: number };

const PLAIN_NAMES: Readonly<Record<string, string>> = {
  staggerChildren: "One after another",
  wordReveal: "Word by word",
  lineReveal: "Line by line",
};

export const styleName = (look: SavedLook) => {
  if (!look.builtIn) return look.name;
  return PLAIN_NAMES[look.name] ?? humanize(look.name);
};

/** The layer a style goes on: the picked one, or the only one in the picked clip. */
export const pickedLayer = (
  timeline: Timeline,
  selection: TimelineSelection | undefined,
): PickedLayer | undefined => {
  const clip = timeline.tracks
    .flatMap((track) => track.clips)
    .find((each) => each.id === selection?.clip);
  if (clip?.kind !== CLIP_KIND.composition) return undefined;
  const rows = elementRows(clip);
  const only = rows.length === 1 ? rows[0] : undefined;
  const row = rows.find((each) => each.element.id === selection?.element) ?? only;
  return row && { clipId: clip.id, element: row.element, duration: row.duration };
};

const assetOf = ({ id, name, kind, data }: SavedLook): StyleAsset | undefined =>
  styleAssetSchema.safeParse({ id, name, kind, data }).data;

const startOf = (asset: StyleAsset | undefined, duration: number) => {
  if (asset?.kind !== STYLE_ASSET_KIND.animation_preset) return undefined;
  if (asset.data.phase !== PRESET_PHASE.out) return undefined;
  return Math.max(0, duration - 1 - asset.data.duration);
};

const needsChildren = (asset: StyleAsset) =>
  asset.kind === STYLE_ASSET_KIND.animation_preset && asset.data.unit === PRESET_UNIT.children;

/** The engine refuses a style that does not suit a layer, such as typing on a picture. */
export const suits = (look: SavedLook, { element, duration }: PickedLayer) => {
  const asset = assetOf(look);
  if (!asset || asset.kind === STYLE_ASSET_KIND.theme) return false;
  if (needsChildren(asset) && !element.children?.length) return false;
  try {
    applyStyleAsset(element, asset, { start: startOf(asset, duration) });
    return true;
  } catch {
    return false;
  }
};

export const layerStyleOp = (
  look: SavedLook,
  { clipId, element, duration }: PickedLayer,
): OpCall => ({
  op: "apply_style_asset",
  input: {
    styleAssetId: look.id,
    clipId,
    elementId: element.id,
    start: startOf(assetOf(look), duration),
  },
});

export const videoLookOp = (look: SavedLook): OpCall => ({
  op: "apply_style_asset",
  input: { styleAssetId: look.id },
});

/** The colours and fonts of a saved look; undefined for an animation or another kind. */
export const themeTokens = (look: SavedLook) => {
  const asset = assetOf(look);
  return asset?.kind === STYLE_ASSET_KIND.theme ? asset.data.tokens : undefined;
};
