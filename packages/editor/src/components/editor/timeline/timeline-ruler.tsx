import { CLIP_KIND, type Timeline } from "clavid-engine/timeline";
import type { FrameStore } from "@/components/player/frame-store";
import { PlayheadMark } from "@/components/player/playhead";
import { clipLabel } from "./clip-pill";
import { type RulerStep, rulerLabel } from "./ruler";

const MINOR_TICK =
  "linear-gradient(to right, color-mix(in oklab, var(--foreground) 14%, transparent) 1px, transparent 1px)";

export type TimelineRulerProps = {
  timeline: Timeline;
  height: number;
  headerWidth: number;
  zoom: number;
  step: RulerStep;
  ticks: readonly number[];
  frames: FrameStore;
  skimLabel: React.RefObject<HTMLSpanElement | null>;
  onPress: (e: React.PointerEvent) => void;
};

/** Time across the top: labelled seconds, minor ticks between them, a mark where each scene starts, and the playhead. */
export const TimelineRuler: React.FC<TimelineRulerProps> = ({
  timeline,
  height,
  headerWidth,
  zoom,
  step,
  ticks,
  frames,
  skimLabel,
  onPress,
}) => {
  const perFrame = zoom / timeline.fps;
  const minor = (step.seconds * zoom) / step.split;
  const scenes = timeline.tracks
    .filter((track) => !track.hidden)
    .flatMap((track) => track.clips)
    .filter((clip) => clip.kind === CLIP_KIND.composition);
  return (
    <div className="sticky top-0 z-30 flex bg-(--ruler)" style={{ height }}>
      <div
        className="sticky left-0 z-10 shrink-0 border-r border-b bg-(--ruler)"
        style={{ width: headerWidth }}
      />
      <div
        className="relative flex-1 cursor-pointer border-b select-none"
        style={{
          backgroundImage: MINOR_TICK,
          backgroundSize: `${minor}px 5px`,
          backgroundPosition: "0 100%",
          backgroundRepeat: "repeat-x",
        }}
        onPointerDown={onPress}
      >
        {ticks.map((seconds) => (
          <span
            key={seconds}
            className="absolute bottom-0 flex h-3/5 items-start border-l border-foreground/25 pl-1 text-[10px] leading-none text-muted-foreground tabular-nums"
            style={{ left: seconds * zoom }}
          >
            {rulerLabel(seconds)}
          </span>
        ))}
        {scenes.map((clip) => (
          <span
            key={clip.id}
            title={`Composition: ${clipLabel(clip, timeline)}`}
            className="absolute top-0 h-1.5 w-[7px] -translate-x-1/2 rounded-b-[2px] bg-(--clip-scene)"
            style={{ left: clip.start * perFrame }}
          />
        ))}
        <span
          ref={skimLabel}
          hidden
          aria-hidden
          className="pointer-events-none absolute top-0.5 z-[1] -translate-x-1/2 rounded-[3px] bg-foreground px-1 py-0.5 text-[9.5px] leading-none font-semibold text-background tabular-nums"
        />
        <PlayheadMark
          frames={frames}
          left={(frame) => frame * perFrame}
          className="pointer-events-none absolute bottom-0 h-2.5 w-2.5 -translate-x-1/2 rounded-t-[3px] bg-playhead shadow-[0_0_10px_1px_var(--playhead)]"
        />
      </div>
    </div>
  );
};
