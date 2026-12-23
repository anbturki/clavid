import { cn } from "@anbase/ui";
import type { MixSettings } from "clavid-engine/player";
import {
  CLIP_KIND,
  type Clip,
  type ClipOf,
  type EasingLibrary,
  type Timeline,
} from "clavid-engine/timeline";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FrameStore } from "@/components/player/frame-store";
import { PlayheadMark } from "@/components/player/playhead";
import { elementRows, type TimelineSelection } from "@/lib/element-rows";
import { type KeyframeTrack, keyframeTracks, keyMarkers, tracksOf } from "@/lib/keyframes";
import { timecode } from "@/lib/timecode";
import { ClipPill, clipLabel } from "./clip-pill";
import { ElementLane } from "./element-lane";
import { KeyframeLanes } from "./keyframe-lanes";
import { viewFromWindow, windowOf, zoomAround } from "./overview";
import { OverviewBar } from "./overview-bar";
import { rulerStep } from "./ruler";
import { ScrollThumb } from "./scroll-thumb";
import { TimelineRuler } from "./timeline-ruler";
import { DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM, TimelineToolbar, ZOOM_STEP } from "./timeline-toolbar";
import { TrackHeader } from "./track-header";
import { audible, muteTrack, soloTrack } from "./track-mix";
import { trackRows } from "./track-rows";
import { useScrollMetrics } from "./use-scroll-metrics";

const HEADER_WIDTH = 184;
const ROW_HEIGHT = 32;
const RULER_HEIGHT = 26;
const TAIL_SECONDS = 10;
const FOLLOW_MARGIN_PX = 24;
const NAMED_CLIP_MIN_PX = 56;
const DURATION_MIN_PX = 120;
/** Pixels of wheel travel that scale the zoom by e: smooth on a trackpad pinch, a few notches on a mouse wheel. */
const WHEEL_ZOOM_PX = 300;
const ZOOM_LIMITS = { min: MIN_ZOOM, max: MAX_ZOOM };

const ZOOM_IN_KEYS: readonly string[] = ["=", "+"];
const ZOOM_OUT_KEYS: readonly string[] = ["-", "_"];
const FIT_KEY = "Z";

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]");

export type TimelineViewProps = {
  timeline: Timeline;
  frames: FrameStore;
  selected: TimelineSelection | undefined;
  onSelect: (selection: TimelineSelection | undefined) => void;
  expanded: ReadonlySet<string>;
  onToggleClip: (clipId: string) => void;
  onSeek: (frame: number) => void;
  mix: MixSettings;
  onMix: (change: Partial<MixSettings>) => void;
  easings: EasingLibrary;
};

const NO_TRACKS: readonly KeyframeTrack[] = [];

const isComposition = (clip: Clip): clip is ClipOf<"composition"> =>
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
      style={{ left: left + 4 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onToggle}
    >
      <Chevron className="size-3.5" />
    </button>
  );
};

/** Every track and clip (top track drawn first); click the ruler to seek, a clip to see its details. */
export const TimelineView: React.FC<TimelineViewProps> = ({
  timeline,
  frames,
  selected,
  onSelect,
  expanded,
  onToggleClip,
  onSeek,
  mix,
  onMix,
  easings,
}) => {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const metrics = useScrollMetrics(scroller);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [keysOpen, setKeysOpen] = useState<ReadonlySet<string>>(() => new Set());
  const tracksByClip = useMemo(
    () =>
      new Map(
        timeline.tracks.flatMap((track) =>
          track.clips.map((clip) => [clip.id, keyframeTracks(clip, easings)] as const),
        ),
      ),
    [timeline, easings],
  );
  const tracksFor = (clip: string, element?: string) =>
    tracksOf(tracksByClip.get(clip) ?? NO_TRACKS, { clip, element });
  const toggleKeys = (key: string) =>
    setKeysOpen((was) => {
      const next = new Set(was);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const pendingScroll = useRef<number | undefined>(undefined);
  const skimLine = useRef<HTMLDivElement>(null);
  const skimLabel = useRef<HTMLSpanElement>(null);

  const perFrame = zoom / timeline.fps;
  const rows = trackRows(timeline);
  const totalSeconds = timeline.durationInFrames / timeline.fps + TAIL_SECONDS;
  const contentWidth = totalSeconds * zoom;
  const laneWidth = Math.max(0, metrics.clientWidth - HEADER_WIDTH);
  const step = rulerStep(zoom);
  const ticks = Array.from(
    { length: Math.ceil(totalSeconds / step.seconds) + 1 },
    (_, i) => i * step.seconds,
  );

  const laneX = (clientX: number) => {
    const box = scroller?.getBoundingClientRect();
    return clientX - (box?.left ?? 0) - HEADER_WIDTH;
  };
  const frameAt = (clientX: number) =>
    Math.max(0, Math.round((laneX(clientX) + (scroller?.scrollLeft ?? 0)) / perFrame));
  const seek = (clientX: number) =>
    onSeek(Math.min(timeline.durationInFrames - 1, frameAt(clientX)));

  /** Zooms keeping the moment `anchor` pixels into the lanes where it is: the playhead when on screen, else the middle. */
  const zoomTo = (next: number, anchor?: number) => {
    const target = clampZoom(next);
    if (target === zoom || !scroller) return;
    const playhead = frames.get() * perFrame - scroller.scrollLeft;
    const onScreen = playhead >= 0 && playhead <= laneWidth;
    const fallback = onScreen ? playhead : laneWidth / 2;
    pendingScroll.current = zoomAround(
      { scrollLeft: scroller.scrollLeft, pointer: anchor ?? fallback, zoom },
      target,
    );
    setZoom(target);
  };
  const stepZoom = (closer: boolean) => zoomTo(closer ? zoom * ZOOM_STEP : zoom / ZOOM_STEP);
  const fit = () => {
    const seconds = timeline.durationInFrames / timeline.fps;
    if (laneWidth <= FOLLOW_MARGIN_PX || seconds <= 0) return;
    pendingScroll.current = 0;
    setZoom(clampZoom((laneWidth - FOLLOW_MARGIN_PX) / seconds));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new zoom is exactly when the pending scroll lands.
  useLayoutEffect(() => {
    if (!scroller || pendingScroll.current === undefined) return;
    scroller.scrollLeft = pendingScroll.current;
    pendingScroll.current = undefined;
  }, [zoom]);

  const follow = useRef(perFrame);
  follow.current = perFrame;
  useEffect(() => {
    if (!scroller) return;
    return frames.subscribe(() => {
      const x = frames.get() * follow.current;
      const visible = scroller.clientWidth - HEADER_WIDTH;
      if (x < scroller.scrollLeft || x > scroller.scrollLeft + visible - FOLLOW_MARGIN_PX)
        scroller.scrollLeft = Math.max(0, x - FOLLOW_MARGIN_PX);
    });
  }, [scroller, frames]);

  const actions = useRef({ zoomTo, stepZoom, fit, zoom, laneX });
  actions.current = { zoomTo, stepZoom, fit, zoom, laneX };

  useEffect(() => {
    if (!scroller) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const run = actions.current;
      const anchor = Math.max(0, run.laneX(e.clientX));
      run.zoomTo(run.zoom * Math.exp(-e.deltaY / WHEEL_ZOOM_PX), anchor);
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [scroller]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const run = actions.current;
      if (ZOOM_IN_KEYS.includes(e.key)) run.stepZoom(true);
      else if (ZOOM_OUT_KEYS.includes(e.key)) run.stepZoom(false);
      else if (e.shiftKey && e.key === FIT_KEY) run.fit();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const skim = (e: React.PointerEvent) => {
    const line = skimLine.current;
    const label = skimLabel.current;
    if (!line || !label || !scroller) return;
    const x = laneX(e.clientX);
    const show = x >= 0 && e.pointerType === "mouse";
    line.hidden = !show;
    label.hidden = !show;
    if (!show) return;
    const at = Math.min(timeline.durationInFrames - 1, frameAt(e.clientX));
    line.style.left = `${HEADER_WIDTH + at * perFrame}px`;
    label.style.left = `${at * perFrame}px`;
    label.textContent = timecode(at, timeline.fps);
  };
  const stopSkim = () => {
    if (skimLine.current) skimLine.current.hidden = true;
    if (skimLabel.current) skimLabel.current.hidden = true;
  };

  const pressRuler = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    seek(e.clientX);
    const scrub = (m: PointerEvent) => seek(m.clientX);
    window.addEventListener("pointermove", scrub);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", scrub), {
      once: true,
    });
  };

  const pressClip = (e: React.PointerEvent, clip: Clip) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect({ clip: clip.id });
  };

  const onWindow = (shown: { from: number; to: number }, resize: boolean) => {
    if (!scroller) return;
    if (!resize) {
      scroller.scrollLeft = shown.from * totalSeconds * zoom;
      return;
    }
    const next = viewFromWindow(shown, { laneWidth, totalSeconds }, ZOOM_LIMITS);
    if (next.zoom === zoom) {
      scroller.scrollLeft = next.scrollLeft;
      return;
    }
    pendingScroll.current = next.scrollLeft;
    setZoom(next.zoom);
  };

  const clipPicked = (clip: Clip) => selected?.clip === clip.id && !selected.element;
  const openCompositions = (clips: readonly Clip[]) =>
    clips.filter(isComposition).filter((clip) => expanded.has(clip.id));

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-card">
      <TimelineToolbar
        timeline={timeline}
        frames={frames}
        zoom={zoom}
        onZoom={(next) => zoomTo(next)}
        onStep={stepZoom}
        onFit={fit}
      />
      {rows.length === 0 && (
        <p className="flex min-h-0 flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
          No clips yet. Ask your agent to add some.
        </p>
      )}
      {rows.length > 0 && (
        <>
          <div className="relative flex min-h-0 flex-1">
            <div
              ref={setScroller}
              id="timeline-lanes"
              className="relative min-h-0 flex-1 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onPointerDown={() => onSelect(undefined)}
              onPointerMove={skim}
              onPointerLeave={stopSkim}
            >
              <div
                className="relative"
                style={{ width: HEADER_WIDTH + contentWidth, minHeight: "100%" }}
              >
                <TimelineRuler
                  timeline={timeline}
                  height={RULER_HEIGHT}
                  headerWidth={HEADER_WIDTH}
                  zoom={zoom}
                  step={step}
                  ticks={ticks}
                  frames={frames}
                  skimLabel={skimLabel}
                  onPress={pressRuler}
                />
                {rows.map(({ track, badge, name, sound }, index) => {
                  const quiet = sound && !audible(mix, track.id);
                  const monitor = sound
                    ? {
                        muted: mix.mutedTracks.includes(track.id),
                        soloed: mix.soloTracks.includes(track.id),
                        onMute: () => onMix(muteTrack(mix, track.id)),
                        onSolo: () => onMix(soloTrack(mix, track.id)),
                      }
                    : undefined;
                  return (
                    <div
                      key={track.id}
                      className={cn(
                        "border-b border-(--track-line)",
                        index % 2 === 1 && "bg-(--row-alt)",
                      )}
                    >
                      <div className="flex" style={{ height: ROW_HEIGHT }}>
                        <div
                          className="sticky left-0 z-[26] shrink-0"
                          style={{ width: HEADER_WIDTH }}
                        >
                          <TrackHeader
                            track={track}
                            badge={badge}
                            name={name}
                            sound={sound}
                            alt={index % 2 === 1}
                            monitor={monitor}
                          />
                        </div>
                        <div className="relative flex-1">
                          {track.clips.map((clip) => {
                            const width = clip.duration * perFrame;
                            return (
                              <div key={clip.id} className="contents">
                                <button
                                  type="button"
                                  aria-pressed={clipPicked(clip)}
                                  aria-label={clipLabel(clip, timeline)}
                                  className={cn(
                                    "absolute inset-y-0 cursor-pointer",
                                    track.hidden && "opacity-40",
                                  )}
                                  style={{ left: clip.start * perFrame, width: Math.max(2, width) }}
                                  onPointerDown={(e) => pressClip(e, clip)}
                                  onClick={() => onSelect({ clip: clip.id })}
                                >
                                  <ClipPill
                                    clip={clip}
                                    timeline={timeline}
                                    selected={clipPicked(clip)}
                                    roomForToggle={isComposition(clip)}
                                    compact={width < NAMED_CLIP_MIN_PX}
                                    showDuration={width >= DURATION_MIN_PX}
                                    quiet={quiet}
                                    keys={keyMarkers(tracksFor(clip.id)).map((marker) => ({
                                      ...marker,
                                      at: (marker.frame - clip.start) * perFrame,
                                    }))}
                                  />
                                </button>
                                {isComposition(clip) && (
                                  <CompositionToggle
                                    clip={clip}
                                    label={clipLabel(clip, timeline)}
                                    open={expanded.has(clip.id)}
                                    left={clip.start * perFrame}
                                    onToggle={() => onToggleClip(clip.id)}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      {openCompositions(track.clips).map((clip) => (
                        <div key={clip.id} id={`elements-${clip.id}`}>
                          {elementRows(clip).map((row) => {
                            const partTracks = tracksFor(clip.id, row.element.id);
                            const open = keysOpen.has(row.key) && partTracks.length > 0;
                            return (
                              <div key={row.key}>
                                <ElementLane
                                  row={row}
                                  headerWidth={HEADER_WIDTH}
                                  perFrame={perFrame}
                                  dimmed={Boolean(track.hidden)}
                                  selected={
                                    selected?.clip === clip.id &&
                                    selected.element === row.element.id
                                  }
                                  inPickedScene={clipPicked(clip)}
                                  frames={frames}
                                  onSelect={() =>
                                    onSelect({ clip: clip.id, element: row.element.id })
                                  }
                                  keys={keyMarkers(partTracks)}
                                  keysOpen={open}
                                  onToggleKeys={() => toggleKeys(row.key)}
                                />
                                {open && (
                                  <KeyframeLanes
                                    clip={clip}
                                    tracks={partTracks}
                                    depth={row.depth}
                                    end={row.start + row.shown}
                                    headerWidth={HEADER_WIDTH}
                                    perFrame={perFrame}
                                    frames={frames}
                                    onSeek={onSeek}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  );
                })}
                <div
                  ref={skimLine}
                  hidden
                  aria-hidden
                  className="pointer-events-none absolute top-0 bottom-0 z-[24] w-px bg-foreground/45"
                />
                <PlayheadMark
                  data-playhead
                  frames={frames}
                  left={(frame) => HEADER_WIDTH + frame * perFrame}
                  className="pointer-events-none absolute top-0 bottom-0 z-[25] w-px bg-playhead shadow-[0_0_6px_var(--playhead)]"
                />
              </div>
            </div>
            <ScrollThumb scroller={scroller} metrics={metrics} top={RULER_HEIGHT} />
          </div>
          <OverviewBar
            timeline={timeline}
            rows={rows}
            totalFrames={totalSeconds * timeline.fps}
            frames={frames}
            shown={windowOf({
              scrollLeft: metrics.scrollLeft,
              laneWidth,
              zoom,
              totalSeconds,
            })}
            headerWidth={HEADER_WIDTH}
            onWindow={onWindow}
          />
        </>
      )}
    </div>
  );
};
