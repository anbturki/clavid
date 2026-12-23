import { Button, Tooltip } from "@anbase/components";
import { cn } from "@anbase/ui";
import type { Clip, EasingLibrary, Timeline } from "clavid-engine/timeline";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { KeyMark } from "@/components/editor/keyframes/key-mark";
import { type FrameStore, useFrame } from "@/components/player/frame-store";
import { nextEdit } from "@/lib/edit-points";
import { keyText, moveText, trackLabel } from "@/lib/keyframe-labels";
import { trackValueAt } from "@/lib/keyframe-values";
import { type KeyframeTrack, keyAt } from "@/lib/keyframes";
import { seconds } from "./detail-row";

export type KeyframeTracksProps = {
  timeline: Timeline;
  clip: Clip;
  tracks: readonly KeyframeTrack[];
  frames: FrameStore;
  easings: EasingLibrary;
  onSeek: (frame: number) => void;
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
}) => {
  const frame = useFrame(frames);
  const points = track.keys.map((key) => key.frame);
  const current = keyAt(track, frame);
  const now = keyText(track, trackValueAt(track, frame, { clip, library: easings }), clip);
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
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
          {trackLabel(track, clip)}
        </span>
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
      </div>
      <p className="flex items-center gap-1.5 text-sm">
        {[...new Set(now.swatches)].map((colour) => (
          <Swatch key={colour} colour={colour} />
        ))}
        <span className="truncate">{now.text}</span>
        <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">now</span>
      </p>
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

/** Each animated setting: its value at the playhead, its keys (click to jump there) and how it moves between them. */
export const KeyframeTracks: React.FC<KeyframeTracksProps> = (props) => {
  if (props.tracks.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 border-t p-3">
      <h3 className="text-xs font-semibold text-foreground/70">Animation</h3>
      <ul className="flex flex-col gap-2">
        {props.tracks.map((track) => (
          <Track key={track.id} {...props} track={track} />
        ))}
      </ul>
    </section>
  );
};
