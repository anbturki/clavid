import { Button, Slider, Tooltip } from "@anbase/components";
import type { Timeline } from "clavid-engine/timeline";
import {
  GalleryHorizontal,
  type LucideIcon,
  UnfoldHorizontal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { FrameStore } from "@/components/player/frame-store";
import { PlayheadTime } from "@/components/player/playhead";

export const MIN_ZOOM = 20;
export const MAX_ZOOM = 400;
export const DEFAULT_ZOOM = 120;
/** One zoom step (a key press or a button) scales by this much. */
export const ZOOM_STEP = 1.25;

export type TimelineToolbarProps = {
  timeline: Timeline;
  frames: FrameStore;
  zoom: number;
  onZoom: (zoom: number) => void;
  onStep: (closer: boolean) => void;
  onFit: () => void;
};

const ToolButton: React.FC<{ icon: LucideIcon; label: string; onClick: () => void }> = ({
  icon: Icon,
  label,
  onClick,
}) => (
  <Tooltip content={label}>
    <Button size="icon-xs" variant="ghost" onClick={onClick} aria-label={label}>
      <Icon />
    </Button>
  </Tooltip>
);

/** The playhead time and zoom over the read-only timeline. */
export const TimelineToolbar: React.FC<TimelineToolbarProps> = (p) => (
  <div className="flex h-9 shrink-0 items-center gap-3 border-b bg-(--panel-head) px-3">
    <h2 className="flex items-center gap-2 text-[13px] font-semibold">
      <GalleryHorizontal className="size-3.5 text-muted-foreground" aria-hidden />
      Timeline
    </h2>
    <span className="text-xs font-semibold text-primary tabular-nums">
      <PlayheadTime frames={p.frames} fps={p.timeline.fps} />
    </span>
    <span className="hidden text-[11px] text-muted-foreground xl:inline">
      Up and Down jump between cuts
    </span>
    <div className="ml-auto flex items-center gap-1">
      <ToolButton icon={ZoomOut} label="Zoom out (-)" onClick={() => p.onStep(false)} />
      <Slider
        className="mx-1 w-28"
        min={MIN_ZOOM}
        max={MAX_ZOOM}
        step={1}
        value={[p.zoom]}
        onValueChange={([next]) => p.onZoom(next ?? DEFAULT_ZOOM)}
        thumbLabels="Timeline zoom"
      />
      <ToolButton icon={ZoomIn} label="Zoom in (=)" onClick={() => p.onStep(true)} />
      <ToolButton
        icon={UnfoldHorizontal}
        label="Show the whole timeline (Shift+Z)"
        onClick={p.onFit}
      />
    </div>
  </div>
);
