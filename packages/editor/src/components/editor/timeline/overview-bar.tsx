import { cn } from "@anbase/ui";
import type { Timeline } from "clavid-engine/timeline";
import { useRef } from "react";
import type { FrameStore } from "@/components/player/frame-store";
import { PlayheadMark } from "@/components/player/playhead";
import { clipTone } from "./clip-pill";
import type { OverviewWindow } from "./overview";
import type { TrackRow } from "./track-rows";

export const OVERVIEW_HEIGHT = 22;

const GRIPS = ["move", "start", "end"] as const;
type Grip = (typeof GRIPS)[number];
const [MOVE, START, END] = GRIPS;

/** The narrowest window the bar lets you drag to, as a share of the whole timeline. */
const MIN_SPAN = 0.01;

/** Arrow keys move the window by a quarter of its length; Home and End go to either end. */
const KEY_SHIFTS: Record<string, ((from: number, span: number) => number) | undefined> = {
  ArrowLeft: (from, span) => from - span / 4,
  ArrowRight: (from, span) => from + span / 4,
  Home: () => 0,
  End: () => 1,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const dragged = (grip: Grip, from: OverviewWindow, delta: number): OverviewWindow => {
  switch (grip) {
    case MOVE: {
      const span = from.to - from.from;
      const start = clamp(from.from + delta, 0, 1 - span);
      return { from: start, to: start + span };
    }
    case START:
      return { from: clamp(from.from + delta, 0, from.to - MIN_SPAN), to: from.to };
    case END:
      return { from: from.from, to: clamp(from.to + delta, from.from + MIN_SPAN, 1) };
  }
};

const Handle: React.FC<{ atStart: boolean; onPointerDown: React.PointerEventHandler }> = ({
  atStart,
  onPointerDown,
}) => (
  <span
    aria-hidden
    className={cn(
      "absolute inset-y-0 flex w-2 cursor-ew-resize items-center justify-center",
      atStart ? "left-0" : "right-0",
    )}
    onPointerDown={onPointerDown}
  >
    <span className="h-2.5 w-0.5 rounded-full bg-foreground/45" />
  </span>
);

export type OverviewBarProps = {
  timeline: Timeline;
  rows: readonly TrackRow[];
  totalFrames: number;
  frames: FrameStore;
  shown: OverviewWindow;
  headerWidth: number;
  /** `resize`: the window's length changed, so the zoom follows; otherwise only the scroll moves. */
  onWindow: (window: OverviewWindow, resize: boolean) => void;
};

/**
 * The whole timeline in miniature under the lanes, with the part on screen as a window:
 * drag the window to scroll, drag its ends to zoom, click elsewhere to jump there.
 */
export const OverviewBar: React.FC<OverviewBarProps> = ({
  timeline,
  rows,
  totalFrames,
  frames,
  shown,
  headerWidth,
  onWindow,
}) => {
  const bar = useRef<HTMLDivElement>(null);

  const grab = (grip: Grip, start: OverviewWindow) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const width = bar.current?.clientWidth ?? 1;
    const x = e.clientX;
    const move = (m: PointerEvent) =>
      onWindow(dragged(grip, start, (m.clientX - x) / width), grip !== MOVE);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", move), {
      once: true,
    });
  };

  const jump = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    const at = (e.clientX - box.left) / box.width;
    const span = shown.to - shown.from;
    const start = clamp(at - span / 2, 0, 1 - span);
    const centred = { from: start, to: start + span };
    onWindow(centred, false);
    grab(MOVE, centred)(e);
  };

  const nudge = (e: React.KeyboardEvent) => {
    const span = shown.to - shown.from;
    const by = KEY_SHIFTS[e.key];
    if (by === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    const start = clamp(by(shown.from, span), 0, 1 - span);
    onWindow({ from: start, to: start + span }, false);
  };

  const share = (frames: number) => `${(frames / totalFrames) * 100}%`;

  return (
    <div className="flex shrink-0 border-t bg-(--panel-head)" style={{ height: OVERVIEW_HEIGHT }}>
      <div className="shrink-0 border-r" style={{ width: headerWidth }} />
      <div
        ref={bar}
        role="scrollbar"
        aria-label="Timeline overview: drag to scroll, drag the ends to zoom"
        aria-orientation="horizontal"
        aria-controls="timeline-lanes"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(shown.from * 100)}
        tabIndex={0}
        onKeyDown={nudge}
        className="relative mx-1.5 flex-1 cursor-pointer touch-none rounded-sm outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
        onPointerDown={jump}
      >
        <div className="pointer-events-none absolute inset-x-0 inset-y-[5px] flex flex-col gap-px opacity-90">
          {rows.map(({ track }) => (
            <div key={track.id} className="relative min-h-px flex-1">
              {track.clips.map((clip) => (
                <span
                  key={clip.id}
                  className="absolute inset-y-0 rounded-[1px]"
                  style={{
                    left: share(clip.start),
                    width: share(clip.duration),
                    backgroundColor: clipTone(clip.kind),
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <PlayheadMark
          frames={frames}
          left={(frame) => share(Math.min(frame, timeline.durationInFrames))}
          className="pointer-events-none absolute inset-y-0.5 w-px bg-playhead"
        />
        <div
          className="absolute inset-y-[2px] cursor-grab rounded-[4px] border border-foreground/35 bg-foreground/[0.08] transition-colors hover:border-primary/70 active:cursor-grabbing"
          style={{ left: `${shown.from * 100}%`, width: `${(shown.to - shown.from) * 100}%` }}
          onPointerDown={grab(MOVE, shown)}
        >
          <Handle atStart onPointerDown={grab(START, shown)} />
          <Handle atStart={false} onPointerDown={grab(END, shown)} />
        </div>
      </div>
    </div>
  );
};
