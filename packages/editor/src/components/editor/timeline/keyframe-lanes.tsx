import { cn } from "@anbase/ui";
import { type Clip, LOOP_MODE, type LoopMode } from "clavid-engine/timeline";
import { KeyMark } from "@/components/editor/keyframes/key-mark";
import { type FrameStore, useFrame } from "@/components/player/frame-store";
import { trackLabel } from "@/lib/keyframe-labels";
import { KEY_SEGMENT, type KeyframeTrack, type KeySegment } from "@/lib/keyframes";

export const KEYFRAME_ROW_HEIGHT = 20;
const HEADER_PADDING_PX = 30;
const INDENT_PX = 12;

/** The line between two keys: solid when it moves, dotted while it holds. */
const LINE = {
  linear: "border-t border-foreground/30",
  eased: "border-t border-foreground/30",
  hold: "border-t border-dashed border-foreground/30",
} as const satisfies Record<KeySegment, string>;

const LOOP_LINE = {
  none: undefined,
  loop: "border-t border-dotted border-primary/50",
  "ping-pong": "border-t border-dotted border-primary/50",
} as const satisfies Record<LoopMode, string | undefined>;

export type KeyframeLanesProps = {
  clip: Clip;
  tracks: readonly KeyframeTrack[];
  depth: number;
  /** Where the part stops showing, so a repeating track can show it carries on. */
  end: number;
  headerWidth: number;
  perFrame: number;
  frames: FrameStore;
  onSeek: (frame: number) => void;
};

/** One row per animated setting of a part, After Effects style: its keys as marks, lines where the value moves. */
export const KeyframeLanes: React.FC<KeyframeLanesProps> = ({
  clip,
  tracks,
  depth,
  end,
  headerWidth,
  perFrame,
  frames,
  onSeek,
}) => {
  const frame = useFrame(frames);
  return (
    <>
      {tracks.map((track) => {
        const last = track.keys.at(-1);
        const loopLine = LOOP_LINE[track.loop ?? LOOP_MODE.none];
        return (
          <div key={track.id} className="flex" style={{ height: KEYFRAME_ROW_HEIGHT }}>
            <div
              className="sticky left-0 z-[26] flex shrink-0 items-center truncate border-r bg-card pr-2 text-[11px] text-muted-foreground"
              style={{ width: headerWidth, paddingLeft: HEADER_PADDING_PX + depth * INDENT_PX }}
              title={trackLabel(track, clip)}
            >
              <span className="truncate">{trackLabel(track, clip)}</span>
            </div>
            <div className="relative flex-1">
              {track.keys.map((key, i) => {
                const next = track.keys[i + 1];
                if (!next || !key.segment) return null;
                return (
                  <span
                    key={`line-${key.frame}`}
                    aria-hidden
                    className={cn("absolute top-1/2", LINE[key.segment])}
                    style={{
                      left: key.frame * perFrame,
                      width: (next.frame - key.frame) * perFrame,
                    }}
                  />
                );
              })}
              {last && loopLine && end > last.frame && (
                <span
                  aria-hidden
                  className={cn("absolute top-1/2", loopLine)}
                  style={{ left: last.frame * perFrame, width: (end - last.frame) * perFrame }}
                />
              )}
              {track.keys.map((key) => {
                const on = key.frame === frame;
                return (
                  <button
                    key={key.frame}
                    type="button"
                    aria-label={`Keyframe at frame ${key.frame}`}
                    className="absolute top-1/2 flex size-3.5 -translate-1/2 cursor-pointer items-center justify-center"
                    style={{ left: key.frame * perFrame }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onSeek(key.frame)}
                  >
                    <KeyMark
                      segment={key.segment ?? KEY_SEGMENT.linear}
                      filled
                      className={cn("size-[7px] text-foreground/75", on && "text-primary")}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
};
