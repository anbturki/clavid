import { cn } from "@anbase/ui";
import { CLIP_KIND, type Clip, type Timeline } from "clavid-engine/timeline";
import { ChevronRight, Music, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clipIcon, clipLabel } from "@/components/editor/timeline/clip-pill";
import { elementIcon, PAST_PARENT_NOTE } from "@/components/editor/timeline/element-lane";
import { type FrameStore, useFrameSelector } from "@/components/player/frame-store";
import {
  type ElementRow,
  elementRows,
  onScreenAt,
  type TimelineSelection,
} from "@/lib/element-rows";
import { revealInPanel } from "@/lib/reveal-in-panel";
import { clock } from "@/lib/time-ago";
import { LiveOnScreen, OnScreen } from "./on-screen";

const INDENT_PX = 14;
const ROW_INSET_PX = 28;

type Scene = { clip: Clip; rows: readonly ElementRow[] };
type SoundTrack = { id: string; clips: readonly Clip[] };

export type LayerOutlineProps = {
  timeline: Timeline;
  frames: FrameStore;
  selected: TimelineSelection | undefined;
  onSelect: (selection: TimelineSelection) => void;
  onSeek: (frame: number) => void;
  /** Clips whose layers show from the start, besides the one under the playhead. */
  initiallyOpen?: readonly string[];
};

const isSound = (clip: Clip) => clip.kind === CLIP_KIND.audio;

const byStart = (a: Clip, b: Clip) => a.start - b.start;

const scenesOf = (timeline: Timeline): Scene[] =>
  timeline.tracks
    .flatMap((track) => track.clips.filter((clip) => !isSound(clip)))
    .sort(byStart)
    .map((clip) => ({
      clip,
      rows: clip.kind === CLIP_KIND.composition ? elementRows(clip) : [],
    }));

/** Audio is not a composition: each audio track is one row, however many times it plays. */
const soundTracksOf = (timeline: Timeline): SoundTrack[] =>
  timeline.tracks
    .map((track) => ({ id: track.id, clips: track.clips.filter(isSound).sort(byStart) }))
    .filter((track) => track.clips.length > 0);

const playingAt = (clip: Clip, frame: number) =>
  frame >= clip.start && frame < clip.start + clip.duration;

const partCount = (scenes: readonly Scene[]) =>
  scenes.reduce((total, scene) => total + scene.rows.length, 0);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const PartRow: React.FC<{
  row: ElementRow;
  scene: Clip;
  frames: FrameStore;
  selected: boolean;
  /** The whole composition is picked, so each of its layers shows as part of the selection. */
  inPickedScene: boolean;
  onPick: () => void;
}> = ({ row, scene, frames, selected, inPickedScene, onPick }) => {
  const Icon = elementIcon(row.element);
  const live = useFrameSelector(frames, (frame) => onScreenAt(row, frame));
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        aria-current={live ? "true" : undefined}
        onClick={onPick}
        className={cn(
          "relative flex h-[26px] w-full items-center gap-2 rounded-md pr-2 text-left text-[12.5px] text-muted-foreground outline-none transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          live && "bg-primary/[0.07] font-medium text-foreground",
          inPickedScene && "text-accent-foreground/90 hover:bg-accent hover:text-accent-foreground",
          selected &&
            "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground",
        )}
        style={{ paddingLeft: ROW_INSET_PX + row.depth * INDENT_PX }}
      >
        <Icon
          className={cn("size-3.5 shrink-0 opacity-80", live && "text-primary opacity-100")}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate">{row.element.name}</span>
        {row.pastParent && (
          <TriangleAlert
            className="size-3.5 shrink-0 text-amber-500"
            aria-label={PAST_PARENT_NOTE}
            role="img"
          />
        )}
        {live ? (
          <LiveOnScreen
            spans={[{ from: row.start - scene.start, length: row.shown }]}
            within={scene.duration}
            tone="live"
            frames={frames}
            offset={scene.start}
          />
        ) : (
          <OnScreen
            spans={[{ from: row.start - scene.start, length: row.shown }]}
            within={scene.duration}
            tone="part"
          />
        )}
      </button>
    </li>
  );
};

const SceneItem: React.FC<{
  scene: Scene;
  timeline: Timeline;
  frames: FrameStore;
  playing: boolean;
  open: boolean;
  selected: TimelineSelection | undefined;
  onToggle: () => void;
  onPick: (selection: TimelineSelection, at: number) => void;
}> = ({ scene, timeline, frames, playing, open, selected, onToggle, onPick }) => {
  const { clip, rows } = scene;
  const Icon = clipIcon(clip.kind);
  const label = clipLabel(clip, timeline);
  const picked = selected?.clip === clip.id && !selected.element;
  const header = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (playing && header.current) revealInPanel(header.current);
  }, [playing]);

  return (
    <li className={cn("flex flex-col rounded-lg", picked && open && "bg-accent/40")}>
      <div
        ref={header}
        className={cn(
          "relative flex h-8 items-center gap-0.5 rounded-lg pr-2 transition-colors",
          picked ? "bg-accent text-accent-foreground" : "hover:bg-foreground/5",
        )}
      >
        {rows.length > 0 ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? `Hide the layers of ${label}` : `Show the layers of ${label}`}
            onClick={onToggle}
            className="ml-1 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight
              className={cn("size-3.5 transition-transform duration-150", open && "rotate-90")}
            />
          </button>
        ) : (
          <span className="ml-1 size-6 shrink-0" aria-hidden />
        )}
        <button
          type="button"
          aria-pressed={picked}
          aria-current={playing ? "true" : undefined}
          onClick={() => onPick({ clip: clip.id }, clip.start)}
          className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{label}</span>
          <span
            className={cn(
              "shrink-0 text-[11px] tabular-nums",
              playing ? "font-semibold text-primary" : "text-muted-foreground",
            )}
          >
            {clock(clip.start, timeline.fps)}
          </span>
          {playing ? (
            <LiveOnScreen
              spans={[{ from: clip.start, length: clip.duration }]}
              within={timeline.durationInFrames}
              tone="scene"
              frames={frames}
            />
          ) : (
            <OnScreen
              spans={[{ from: clip.start, length: clip.duration }]}
              within={timeline.durationInFrames}
              tone="scene"
            />
          )}
        </button>
      </div>
      {open && rows.length > 0 && (
        <ul className="flex flex-col gap-0.5 pt-0.5 pb-1">
          {rows.map((row) => (
            <PartRow
              key={row.key}
              row={row}
              scene={clip}
              frames={frames}
              inPickedScene={picked}
              selected={selected?.clip === clip.id && selected.element === row.element.id}
              onPick={() => onPick({ clip: clip.id, element: row.element.id }, row.start)}
            />
          ))}
        </ul>
      )}
    </li>
  );
};

const SoundRow: React.FC<{
  track: SoundTrack;
  timeline: Timeline;
  frames: FrameStore;
  selected: TimelineSelection | undefined;
  onPick: (selection: TimelineSelection, at: number) => void;
}> = ({ track, timeline, frames, selected, onPick }) => {
  const live = useFrameSelector(frames, (frame) =>
    track.clips.some((clip) => playingAt(clip, frame)),
  );
  const [first] = track.clips;
  if (!first) return null;
  const picked = track.clips.some((clip) => clip.id === selected?.clip);
  const times = track.clips.length;
  return (
    <li>
      <button
        type="button"
        aria-pressed={picked}
        aria-current={live ? "true" : undefined}
        onClick={() => onPick({ clip: first.id }, first.start)}
        className={cn(
          "flex h-8 w-full items-center gap-2 rounded-lg pr-2 pl-[34px] text-left outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring",
          live && "bg-(--clip-sound)/10",
          picked && "bg-accent text-accent-foreground hover:bg-accent",
        )}
      >
        <Music className="size-3.5 shrink-0 text-(--clip-sound)" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
          {clipLabel(first, timeline)}
        </span>
        {times > 1 && (
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{times} times</span>
        )}
        {live ? (
          <LiveOnScreen
            spans={track.clips.map((clip) => ({ from: clip.start, length: clip.duration }))}
            within={timeline.durationInFrames}
            tone="sound"
            frames={frames}
          />
        ) : (
          <OnScreen
            spans={track.clips.map((clip) => ({ from: clip.start, length: clip.duration }))}
            within={timeline.durationInFrames}
            tone="sound"
          />
        )}
      </button>
    </li>
  );
};

/** Every composition in play order with its layers; the one under the playhead is marked and opens by itself. */
export const LayerOutline: React.FC<LayerOutlineProps> = ({
  timeline,
  frames,
  selected,
  onSelect,
  onSeek,
  initiallyOpen = [],
}) => {
  const scenes = scenesOf(timeline);
  const sounds = soundTracksOf(timeline);
  const current = useFrameSelector(
    frames,
    (frame) => scenes.find((scene) => playingAt(scene.clip, frame))?.clip.id,
  );
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(initiallyOpen));
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const isOpen = (id: string) => opened.has(id) || (id === current && !folded.has(id));

  const toggle = (id: string) => {
    const closing = isOpen(id);
    setOpened((was) => {
      const next = new Set(was);
      if (closing) next.delete(id);
      else next.add(id);
      return next;
    });
    setFolded((was) => {
      const next = new Set(was);
      if (closing) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const pick = (selection: TimelineSelection, at: number) => {
    onSelect(selection);
    onSeek(at);
  };

  if (scenes.length === 0 && sounds.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
        Nothing here yet. Ask your agent to start the video.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="shrink-0 px-4 pt-3 pb-2 text-xs text-muted-foreground">
        {plural(scenes.length, "composition", "compositions")},{" "}
        {plural(partCount(scenes), "layer", "layers")},{" "}
        {plural(sounds.length, "audio track", "audio tracks")}
      </p>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto px-2 pb-3">
        <ul className="flex flex-col gap-px">
          {scenes.map((scene) => (
            <SceneItem
              key={scene.clip.id}
              scene={scene}
              timeline={timeline}
              frames={frames}
              playing={scene.clip.id === current}
              open={isOpen(scene.clip.id)}
              selected={selected}
              onToggle={() => toggle(scene.clip.id)}
              onPick={pick}
            />
          ))}
        </ul>
        {sounds.length > 0 && (
          <section aria-label="Audio" className="mt-4 flex flex-col gap-0.5 border-t pt-3">
            <h3 className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Audio</h3>
            <ul className="flex flex-col gap-px">
              {sounds.map((track) => (
                <SoundRow
                  key={track.id}
                  track={track}
                  timeline={timeline}
                  frames={frames}
                  selected={selected}
                  onPick={pick}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};
