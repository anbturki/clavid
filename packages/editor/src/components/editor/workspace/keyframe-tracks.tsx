import { Button, Tooltip } from "@anbase/components";
import { cn } from "@anbase/ui";
import { CLIP_KIND, type Clip, type EasingLibrary, type Timeline } from "clavid-engine/timeline";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { KeyMark } from "@/components/editor/keyframes/key-mark";
import { type FrameStore, useFrame } from "@/components/player/frame-store";
import { nextEdit } from "@/lib/edit-points";
import { elementRows } from "@/lib/element-rows";
import { stopMoving } from "@/lib/keyframe-edits";
import { keyText, moveText, trackLabel } from "@/lib/keyframe-labels";
import { trackValueAt } from "@/lib/keyframe-values";
import { type KeyframeTrack, keyAt } from "@/lib/keyframes";
import { type EditVideo, MAX_LABEL } from "@/lib/use-videos";
import { seconds } from "./detail-row";
import { KeyEditor, type SaveTrack } from "./key-editor";
import { StartMoving } from "./start-moving";

export type KeyframeTracksProps = {
  timeline: Timeline;
  clip: Clip;
  tracks: readonly KeyframeTrack[];
  frames: FrameStore;
  easings: EasingLibrary;
  onSeek: (frame: number) => void;
  /** The layer the tracks belong to; none for the clip itself. */
  elementId: string | undefined;
  onEdit: EditVideo;
};

const Swatch: React.FC<{ colour: string }> = ({ colour }) => (
  <span className="size-3 shrink-0 rounded-sm ring-1 ring-border" style={{ background: colour }} />
);

const Track: React.FC<KeyframeTracksProps & { track: KeyframeTrack }> = ({
  timeline,
  clip,
  track,
  frames,
  easings,
  onSeek,
  onEdit,
}) => {
  const frame = useFrame(frames);
  const points = track.keys.map((key) => key.frame);
  const current = keyAt(track, frame);
  const value = trackValueAt(track, frame, { clip, library: easings });
  const now = keyText(track, value, clip);
  const label = trackLabel(track, clip);
  const save: SaveTrack = async (did, op) => {
    if (op) await onEdit({ label: `${did} ${label.toLowerCase()}`.slice(0, MAX_LABEL), ops: [op] });
  };
  const before = nextEdit(points, frame, -1);
  const after = nextEdit(points, frame, 1);
  return (
    <li className="flex flex-col gap-1.5 rounded-md bg-muted/50 p-2">
      <div className="flex items-center gap-2">
        <KeyMark
          segment={current?.segment}
          filled={Boolean(current)}
          className={cn(current ? "text-primary" : "text-muted-foreground")}
        />
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{label}</span>
        <Tooltip content="Previous keyframe (Shift+Up)">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Previous keyframe"
            disabled={before === frame}
            onClick={() => onSeek(before)}
          >
            <ChevronLeft />
          </Button>
        </Tooltip>
        <Tooltip content="Next keyframe (Shift+Down)">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Next keyframe"
            disabled={after === frame}
            onClick={() => onSeek(after)}
          >
            <ChevronRight />
          </Button>
        </Tooltip>
        <Tooltip content="Stop moving, and stay as it is now">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Stop moving ${label.toLowerCase()}`}
            onClick={() => void save("Stopped moving", stopMoving(track, clip, value, timeline))}
          >
            <X />
          </Button>
        </Tooltip>
      </div>
      <p className="flex items-center gap-1.5 text-sm">
        {[...new Set(now.swatches)].map((colour) => (
          <Swatch key={colour} colour={colour} />
        ))}
        <span className="truncate">{now.text}</span>
        <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">now</span>
      </p>
      <KeyEditor
        timeline={timeline}
        clip={clip}
        track={track}
        label={label}
        frame={frame}
        value={value}
        onSeek={onSeek}
        onSave={save}
      />
      <ol className="flex flex-col gap-px">
        {track.keys.map((key, index) => {
          const on = key.frame === frame;
          const shown = keyText(track, key.value, clip);
          return (
            <li key={key.frame}>
              <button
                type="button"
                onClick={() => onSeek(key.frame)}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "grid w-full grid-cols-[auto_3.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded px-1.5 py-1 text-left text-xs text-muted-foreground outline-none transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  on && "bg-primary/10 text-foreground",
                )}
              >
                <KeyMark segment={key.segment} filled={on} className={cn(on && "text-primary")} />
                <span className="tabular-nums">{seconds(key.frame, timeline.fps)}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  {[...new Set(shown.swatches)].map((colour) => (
                    <Swatch key={colour} colour={colour} />
                  ))}
                  <span className="truncate">{shown.text}</span>
                </span>
                <span className="truncate text-[11px]">{moveText(track, index)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </li>
  );
};

const startInClip = (clip: Clip, elementId: string | undefined) => {
  if (clip.kind !== CLIP_KIND.composition || elementId === undefined) return 0;
  const row = elementRows(clip).find((r) => r.element.id === elementId);
  return row ? row.start - clip.start : 0;
};

/** Each moving setting: its value at the playhead to change, its keyframes (click to jump there) and how it moves between them. */
export const KeyframeTracks: React.FC<KeyframeTracksProps> = (props) => {
  const { timeline, clip, tracks, elementId, frames, onEdit } = props;
  const origin = clip.start + startInClip(clip, elementId);
  const at = () =>
    Math.min(clip.start + clip.duration - origin, Math.max(0, frames.get() - origin));
  return (
    <section className="flex flex-col gap-2 border-t p-3">
      <h3 className="text-xs font-semibold text-foreground/70">Animation</h3>
      <ul className="flex flex-col gap-2 empty:hidden">
        {tracks.map((track) => (
          <Track key={track.id} {...props} track={track} />
        ))}
      </ul>
      <StartMoving
        timeline={timeline}
        clip={clip}
        elementId={elementId}
        at={at}
        onSave={(name, op) =>
          onEdit({ label: `Made ${name.toLowerCase()} move`.slice(0, MAX_LABEL), ops: [op] })
        }
      />
    </section>
  );
};
