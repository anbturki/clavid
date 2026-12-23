import { cn } from "@anbase/ui";
import { CLIP_KIND, type Clip, type ClipOf, type Timeline } from "clavid-engine/timeline";
import { ChevronDown, ChevronRight } from "lucide-react";
import { CLIP_GRIP, type ClipGrip } from "@/lib/clip-moves";
import type { KeyMarker } from "@/lib/keyframes";
import { ClipPill, clipLabel } from "./clip-pill";

const NAMED_CLIP_MIN_PX = 56;
const DURATION_MIN_PX = 120;
/** Narrower clips keep their whole width for moving; their length is in Details. */
const TRIMMABLE_MIN_PX = 24;

export const isComposition = (clip: Clip): clip is ClipOf<"composition"> =>
  clip.kind === CLIP_KIND.composition;

const CompositionToggle: React.FC<{
  clip: Clip;
  label: string;
  open: boolean;
  left: number;
  onToggle: () => void;
}> = ({ clip, label, open, left, onToggle }) => {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={`elements-${clip.id}`}
      aria-label={open ? `Hide the layers of ${label}` : `Show the layers of ${label}`}
      className="absolute top-1/2 z-[1] flex size-[18px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-[4px] text-white/90 hover:bg-white/20"
      style={{ left: left + 6 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onToggle}
    >
      <Chevron className="size-3.5" />
    </button>
  );
};

const TrimEdge: React.FC<{ left: number; onPress: (e: React.PointerEvent) => void }> = ({
  left,
  onPress,
}) => (
  <div
    aria-hidden
    className="absolute inset-y-[3px] z-[2] w-1.5 cursor-ew-resize rounded-[3px] hover:bg-white/60"
    style={{ left }}
    onPointerDown={onPress}
  />
);

export type TrackClipProps = {
  clip: Clip;
  timeline: Timeline;
  perFrame: number;
  selected: boolean;
  hidden: boolean;
  quiet: boolean;
  /** Its track can be changed by dragging. */
  editable: boolean;
  held: boolean;
  open: boolean;
  keys: readonly KeyMarker[];
  onPress: (e: React.PointerEvent, grip: ClipGrip) => void;
  onSelect: () => void;
  onToggle: () => void;
};

/** One clip on its track: drag it to move it, drag an edge to trim it. */
export const TrackClip: React.FC<TrackClipProps> = ({
  clip,
  timeline,
  perFrame,
  selected,
  hidden,
  quiet,
  editable,
  held,
  open,
  keys,
  onPress,
  onSelect,
  onToggle,
}) => {
  const left = clip.start * perFrame;
  const width = Math.max(2, clip.duration * perFrame);
  const label = clipLabel(clip, timeline);
  const right = left + width;
  return (
    <div className="contents">
      <button
        type="button"
        aria-pressed={selected}
        aria-label={label}
        className={cn(
          "absolute inset-y-0 cursor-pointer",
          hidden && "opacity-40",
          held && "z-[1] cursor-grabbing opacity-80",
        )}
        style={{ left, width }}
        onPointerDown={(e) => onPress(e, CLIP_GRIP.move)}
        onClick={onSelect}
      >
        <ClipPill
          clip={clip}
          timeline={timeline}
          selected={selected}
          roomForToggle={isComposition(clip)}
          compact={width < NAMED_CLIP_MIN_PX}
          showDuration={width >= DURATION_MIN_PX}
          quiet={quiet}
          keys={keys.map((marker) => ({ ...marker, at: (marker.frame - clip.start) * perFrame }))}
        />
      </button>
      {editable && width >= TRIMMABLE_MIN_PX && (
        <>
          <TrimEdge left={left} onPress={(e) => onPress(e, CLIP_GRIP.start)} />
          <TrimEdge left={right - 6} onPress={(e) => onPress(e, CLIP_GRIP.end)} />
        </>
      )}
      {isComposition(clip) && (
        <CompositionToggle clip={clip} label={label} open={open} left={left} onToggle={onToggle} />
      )}
    </div>
  );
};
