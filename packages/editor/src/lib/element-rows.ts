import type { Element } from "clavid-engine/timeline";

/** One element of a composition as a timeline row; frames are absolute, `shown` stops at the parent's end. */
export type ElementRow = {
  key: string;
  element: Element;
  parent: Element | undefined;
  depth: number;
  start: number;
  duration: number;
  shown: number;
  pastParent: boolean;
};

type CompositionTiming = {
  id: string;
  start: number;
  duration: number;
  elements: readonly Element[];
};

export const elementRowKey = (clipId: string, elementId: string) => `${clipId}/${elementId}`;

const walk = (
  clipId: string,
  elements: readonly Element[],
  parent: Element | undefined,
  parentStart: number,
  span: number,
  depth: number,
): ElementRow[] =>
  elements.flatMap((element) => {
    const start = element.start ?? 0;
    const duration = element.duration ?? Math.max(0, span - start);
    const pastParent = start >= span || start + duration > span;
    const row: ElementRow = {
      key: elementRowKey(clipId, element.id),
      element,
      parent,
      depth,
      start: parentStart + start,
      duration,
      shown: Math.max(0, Math.min(duration, span - start)),
      pastParent,
    };
    const children = walk(clipId, element.children ?? [], element, row.start, duration, depth + 1);
    return [row, ...children];
  });

/** Whether a part is on screen at `frame`: from its start until the part its scene shows ends. */
export const onScreenAt = (row: ElementRow, frame: number) =>
  frame >= row.start && frame < row.start + row.shown;

/** Every element and repeater of a composition clip, parents before their children, as the timeline lists them. */
export const elementRows = (clip: CompositionTiming): ElementRow[] =>
  walk(clip.id, clip.elements, undefined, clip.start, clip.duration, 0);

/** What the timeline has picked: a clip, or one element inside a composition clip. */
export type TimelineSelection = { clip: string; element?: string };
