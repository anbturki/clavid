import {
  applyOps,
  CLIP_KIND,
  type ClipOf,
  type Element,
  findProperty,
  isColor,
  type OpCall,
  PLATFORM_CATALOGUE,
  type Timeline,
} from "clavid-engine/timeline";
import type { MediaFile, SavedScene } from "./api";
import { type Added, assetFor, clipIdFor, type Place, trackWithRoom } from "./new-clips";

export const SLOT_KINDS = ["words", "picture", "colour"] as const;
export type SlotKind = (typeof SLOT_KINDS)[number];
export const SLOT_KIND = {
  words: "words",
  picture: "picture",
  colour: "colour",
} as const satisfies { readonly [K in SlotKind]: K };

type Slot = SavedScene["slots"][number];
export type SlotChoice = { kind: SlotKind; slot: Slot; now: string };

const KIND_OF: Readonly<Record<string, SlotKind>> = {
  text: SLOT_KIND.words,
  asset: SLOT_KIND.picture,
  color: SLOT_KIND.colour,
  fill: SLOT_KIND.colour,
};

const everyElement = (elements: readonly Element[]): Element[] =>
  elements.flatMap((element) => [element, ...everyElement(element.children ?? [])]);

const LONGEST_LABEL = 200;

/** Everything in a scene worth changing on each use: its words, pictures and plain colours. */
export const slotChoices = (clip: ClipOf<"composition">): SlotChoice[] => {
  const found = everyElement(clip.elements).flatMap((element) =>
    Object.entries(element.props).flatMap(([property, value]) => {
      const kind = KIND_OF[property];
      const moves = element.keyframes?.[property] !== undefined;
      if (!kind || moves || typeof value !== "string") return [];
      if (kind === SLOT_KIND.colour && !isColor(value)) return [];
      return [{ kind, element, property, value }];
    }),
  );
  return found.map(({ kind, element, property, value }, index) => ({
    kind,
    now: value,
    slot: {
      name: `${kind}-${index + 1}`,
      label: (kind === SLOT_KIND.colour ? `${element.name}, colour` : element.name).slice(
        0,
        LONGEST_LABEL,
      ),
      element: element.id,
      property,
    },
  }));
};

/** The setting a slot changes, as the saved scene has it; undefined when the scene no longer has it. */
export const slotSetting = (scene: SavedScene, slot: Slot) => {
  const element = everyElement(scene.elements).find((each) => each.id === slot.element);
  if (!element) return undefined;
  const def = findProperty(PLATFORM_CATALOGUE, slot.property, element.primitive, element.geometry);
  return { def, value: element.props[slot.property] ?? def?.default };
};

export const isPictureSlot = (slot: Slot) => slot.property === "asset";

/** What a person filled in: a value for a setting, or a file for a picture. */
export type Filled = {
  values: Readonly<Record<string, unknown>>;
  files: Readonly<Record<string, MediaFile>>;
};

/** Places a saved scene at the playhead, on a track with room, with its slots filled in. */
export const sceneOps = (
  timeline: Timeline,
  scene: SavedScene,
  { values, files }: Filled,
  place: Place,
): Added => {
  const ops: OpCall[] = [];
  const slots: Record<string, unknown> = { ...values };
  let now = timeline;
  for (const [slot, file] of Object.entries(files)) {
    const added = assetFor(now, file.src);
    now = applyOps(now, added.ops).timeline;
    ops.push(...added.ops);
    slots[slot] = added.asset;
  }
  const clipId = clipIdFor(timeline, scene.id);
  const duration = scene.duration ?? timeline.fps;
  const trackId = trackWithRoom(timeline, {
    id: clipId,
    kind: CLIP_KIND.composition,
    start: place.frame,
    duration,
    elements: scene.elements,
  })?.id;
  ops.push({
    op: "insert_template",
    input: { templateId: scene.id, start: place.frame, duration, clipId, trackId, slots },
  });
  return { ops, selection: { clip: clipId } };
};
