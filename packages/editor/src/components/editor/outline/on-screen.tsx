import { cn } from "@anbase/ui";
import { type FrameStore, useFrame } from "@/components/player/frame-store";

const TONES = {
  scene: "bg-primary",
  part: "bg-foreground/45",
  live: "bg-primary",
  sound: "bg-emerald-500",
} as const;

export type OnScreenTone = keyof typeof TONES;

export type Span = { from: number; length: number };

const MIN_VISIBLE_PERCENT = 3;

const percent = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

/** A small bar of when something is on screen within its whole: a scene within the video, a part within its scene, each play of a sound. `at` marks the playhead while it is inside. */
export const OnScreen: React.FC<{
  spans: readonly Span[];
  within: number;
  tone: OnScreenTone;
  at?: number;
}> = ({ spans, within, tone, at }) => (
  <span
    aria-hidden
    className="relative h-1 w-12 shrink-0 overflow-hidden rounded-full bg-foreground/10"
  >
    {spans.map((span) => (
      <span
        key={span.from}
        className={cn("absolute inset-y-0 rounded-full", TONES[tone])}
        style={{
          left: `${percent(span.from, within)}%`,
          width: `${Math.max(MIN_VISIBLE_PERCENT, percent(span.length, within))}%`,
        }}
      />
    ))}
    {at !== undefined && at >= 0 && at < within && (
      <span
        className="absolute -inset-y-px w-0.5 -translate-x-1/2 rounded-full bg-playhead"
        style={{ left: `${percent(at, within)}%` }}
      />
    )}
  </span>
);

/** `OnScreen` whose marker follows the playhead; `offset` is where its whole starts in the video. Only this re-renders per frame. */
export const LiveOnScreen: React.FC<{
  spans: readonly Span[];
  within: number;
  tone: OnScreenTone;
  frames: FrameStore;
  offset?: number;
}> = ({ frames, offset = 0, ...bar }) => <OnScreen {...bar} at={useFrame(frames) - offset} />;
