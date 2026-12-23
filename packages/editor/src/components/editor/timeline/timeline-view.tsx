import { cn } from "@anbase/ui";
import type { MixSettings } from "clavid-engine/player";
import type { Clip, EasingLibrary, Timeline } from "clavid-engine/timeline";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FrameStore } from "@/components/player/frame-store";
import { PlayheadMark } from "@/components/player/playhead";
import type { ClipGrip } from "@/lib/clip-moves";
import { elementRows, type TimelineSelection } from "@/lib/element-rows";
import { type KeyframeTrack, keyframeTracks, keyMarkers, tracksOf } from "@/lib/keyframes";
import { carriesMedia, type Dropped, droppedFrom } from "@/lib/media-drag";
import type { Place } from "@/lib/new-clips";
import { timecode } from "@/lib/timecode";
import type { EditVideo } from "@/lib/use-videos";
import { ElementLane } from "./element-lane";
import { KeyframeLanes } from "./keyframe-lanes";
import { viewFromWindow, windowOf, zoomAround } from "./overview";
import { OverviewBar } from "./overview-bar";
import { rulerStep } from "./ruler";
import { ScrollThumb } from "./scroll-thumb";
import { TimelineRuler } from "./timeline-ruler";
import { DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM, TimelineToolbar, ZOOM_STEP } from "./timeline-toolbar";
import { isComposition, TrackClip } from "./track-clip";
import { TrackHeader } from "./track-header";
import { TrackMenu } from "./track-menu";
import { audible, muteTrack, soloTrack } from "./track-mix";
import { trackRows } from "./track-rows";
import { useClipDrag } from "./use-clip-drag";
import { useScrollMetrics } from "./use-scroll-metrics";

const HEADER_WIDTH = 184;
const ROW_HEIGHT = 32;
const RULER_HEIGHT = 26;
const TAIL_SECONDS = 10;
const FOLLOW_MARGIN_PX = 24;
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
  /** Saves a clip moved or trimmed by dragging; left out, the timeline is only for looking. */
  onEdit?: EditVideo;
  tools?: React.ReactNode;
  /** Takes media dropped on the lanes, at the frame and track it was dropped on. */
  onDropMedia?: (dropped: Dropped, place: Place) => void;
};

const NO_TRACKS: readonly KeyframeTrack[] = [];

/** Every track and clip (top track drawn first); click the ruler to seek, a clip to see its details. */
export const TimelineView: React.FC<TimelineViewProps> = ({
  timeline: saved,
  frames,
  selected,
  onSelect,
  expanded,
  onToggleClip,
  onSeek,
  mix,
  onMix,
  easings,
  onEdit,
  tools,
  onDropMedia,
}) => {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const metrics = useScrollMetrics(scroller);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const perFrame = zoom / saved.fps;
  const drag = useClipDrag({
    timeline: saved,
    frames,
    perFrame,
    scroller,
    headerWidth: HEADER_WIDTH,
    onEdit,
  });
  const timeline = drag.shown;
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

  // Rows keep their place while a clip is dragged out of one; the emptied track goes when the move is saved.
  const rows = trackRows(saved).map((row) => ({
    ...row,
    track: timeline.tracks.find((track) => track.id === row.track.id) ?? {
      ...row.track,
      clips: [],
    },
  }));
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

  const skim = (e: { clientX: number }) => {
    const line = skimLine.current;
    const label = skimLabel.current;
    if (!line || !label || !scroller) return;
    const x = laneX(e.clientX);
    const show = x >= 0;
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

  const pressClip = (e: React.PointerEvent, clip: Clip, grip: ClipGrip, editable: boolean) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect({ clip: clip.id });
    if (editable) drag.press(e, clip, grip);
  };

  const dropMedia = (e: React.DragEvent) => {
    stopSkim();
    if (!onDropMedia || !carriesMedia(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    const over = e.target instanceof Element && e.target.closest<HTMLElement>("[data-track]");
    const trackId = over ? over.dataset.track : undefined;
    onDropMedia(droppedFrom(e.dataTransfer), { frame: frameAt(e.clientX), trackId });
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
        tools={tools}
      />
      {rows.length === 0 && (
        <p className="flex min-h-0 flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
          No clips yet. Add some, or ask your agent.
        </p>
      )}
      {rows.length > 0 && (
        <>
          <div className="relative flex min-h-0 flex-1">
            {/* biome-ignore lint/a11y/noStaticElementInteractions: only takes dropped files; the Add panel does the same with buttons */}
            <div
              ref={setScroller}
              id="timeline-lanes"
              className="relative min-h-0 flex-1 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onPointerDown={() => onSelect(undefined)}
              onPointerMove={(e) => e.pointerType === "mouse" && skim(e)}
              onPointerLeave={stopSkim}
              onDragOver={(e) => onDropMedia && carriesMedia(e.dataTransfer) && skim(e)}
              onDragLeave={stopSkim}
              onDrop={dropMedia}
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
                  const editable = onEdit !== undefined && !track.locked;
                  return (
                    <div
                      key={track.id}
                      data-track={track.id}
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
                            menu={
                              onEdit && <TrackMenu track={track} badge={badge} onEdit={onEdit} />
                            }
                          />
                        </div>
                        <div className="relative flex-1">
                          {track.clips.map((clip) => (
                            <TrackClip
                              key={clip.id}
                              clip={clip}
                              timeline={timeline}
                              perFrame={perFrame}
                              selected={clipPicked(clip)}
                              hidden={Boolean(track.hidden)}
                              quiet={quiet}
                              editable={editable}
                              held={drag.held === clip.id}
                              open={expanded.has(clip.id)}
                              keys={keyMarkers(tracksFor(clip.id))}
                              onPress={(e, grip) => pressClip(e, clip, grip, editable)}
                              onSelect={() => onSelect({ clip: clip.id })}
                              onToggle={() => onToggleClip(clip.id)}
                            />
                          ))}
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
