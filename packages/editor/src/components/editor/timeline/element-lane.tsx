import { cn } from "@anbase/ui";
import {
  type Element,
  GEOMETRY,
  type Geometry,
  PRIMITIVE,
  type Primitive,
} from "clavid-engine/timeline";
import {
  Circle,
  Copy,
  Group,
  Hexagon,
  Image,
  type LucideIcon,
  Minus,
  Spline,
  Square,
  TriangleAlert,
  Type,
} from "lucide-react";

import { KeyMark } from "@/components/editor/keyframes/key-mark";
import { type FrameStore, useFrameSelector } from "@/components/player/frame-store";
import { type ElementRow, onScreenAt } from "@/lib/element-rows";
import { elementKindLabel } from "@/lib/element-values";
import type { KeyMarker } from "@/lib/keyframes";

export const ELEMENT_ROW_HEIGHT = 24;
const INDENT_PX = 12;
const HEADER_PADDING_PX = 18;

const PRIMITIVE_ICONS: Record<Primitive, LucideIcon> = {
  [PRIMITIVE.group]: Group,
  [PRIMITIVE.shape]: Square,
  [PRIMITIVE.text]: Type,
  [PRIMITIVE.media]: Image,
  [PRIMITIVE.repeater]: Copy,
};

const GEOMETRY_ICONS: Record<Geometry, LucideIcon> = {
  [GEOMETRY.box]: Square,
  [GEOMETRY.ellipse]: Circle,
  [GEOMETRY.polygon]: Hexagon,
  [GEOMETRY.path]: Spline,
  [GEOMETRY.line]: Minus,
};

export const elementIcon = (element: Element): LucideIcon =>
  element.geometry ? GEOMETRY_ICONS[element.geometry] : PRIMITIVE_ICONS[element.primitive];

export const PAST_PARENT_NOTE = "Runs past the end of what holds it, so the rest is not shown.";

export type ElementLaneProps = {
  row: ElementRow;
  headerWidth: number;
  perFrame: number;
  selected: boolean;
  /** The whole scene is picked, so this part shows as part of the selection. */
  inPickedScene: boolean;
  /** The playhead; the lane is marked while its part is on screen. */
  frames: FrameStore;
  dimmed: boolean;
  onSelect: () => void;
  /** Every keyframe of the part, its own and its words', at absolute frames. */
  keys: readonly KeyMarker[];
  keysOpen: boolean;
  onToggleKeys: () => void;
};

/** One element of an expanded composition: its name indented under its parent, and a bar where it plays. */
export const ElementLane: React.FC<ElementLaneProps> = ({
  row,
  headerWidth,
  perFrame,
  selected,
  inPickedScene,
  frames,
  dimmed,
  onSelect,
  keys,
  keysOpen,
  onToggleKeys,
}) => {
  const live = useFrameSelector(frames, (frame) => onScreenAt(row, frame));
  const Icon = elementIcon(row.element);
  const label = `${row.element.name}, ${elementKindLabel(row.element).toLowerCase()}`;
  const select = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect();
  };
  return (
    <div className={cn("flex", dimmed && "opacity-40")} style={{ height: ELEMENT_ROW_HEIGHT }}>
      <div
        className={cn(
          "sticky left-0 z-[26] flex shrink-0 items-center border-r bg-card pr-1 text-[11.5px] text-muted-foreground",
          live && "font-medium text-foreground",
          inPickedScene && "bg-accent/40 text-accent-foreground",
          selected && "bg-accent text-accent-foreground",
        )}
        style={{ width: headerWidth }}
      >
        <button
          type="button"
          aria-pressed={selected}
          aria-label={label}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 pr-1 text-left hover:text-foreground"
          style={{ paddingLeft: HEADER_PADDING_PX + row.depth * INDENT_PX }}
          onPointerDown={select}
          onClick={onSelect}
        >
          <Icon className={cn("size-3 shrink-0", live && "text-primary")} aria-hidden />
          <span className="truncate">{row.element.name}</span>
          {row.pastParent && (
            <TriangleAlert
              className="ml-auto size-3.5 shrink-0 text-amber-500"
              aria-label={PAST_PARENT_NOTE}
              role="img"
            />
          )}
        </button>
        {keys.length > 0 && (
          <button
            type="button"
            aria-expanded={keysOpen}
            aria-label={keysOpen ? "Hide keyframes" : "Show keyframes"}
            title={keysOpen ? "Hide keyframes" : "Show keyframes"}
            className={cn(
              "flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground",
              keysOpen && "text-primary",
            )}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onToggleKeys}
          >
            <KeyMark segment={undefined} filled={keysOpen} className="size-[7px]" />
          </button>
        )}
      </div>
      <div className="relative flex-1">
        {row.shown > 0 && (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            title={row.element.name}
            className={cn(
              "absolute inset-y-[6px] cursor-pointer rounded-[3px] bg-(--clip-scene)/30 transition-colors hover:bg-(--clip-scene)/45",
              live && "bg-(--clip-scene)/60",
              inPickedScene && "bg-(--clip-scene)/55",
              selected && "bg-(--clip-scene)/60 ring-2 ring-primary",
            )}
            style={{ left: row.start * perFrame, width: Math.max(2, row.shown * perFrame) }}
            onPointerDown={select}
            onClick={onSelect}
          />
        )}
        {keys.map((key) => (
          <KeyMark
            key={key.frame}
            segment={key.segment}
            filled
            className="pointer-events-none absolute top-1/2 size-[7px] -translate-1/2 text-foreground/85"
            style={{ left: key.frame * perFrame }}
          />
        ))}
      </div>
    </div>
  );
};
