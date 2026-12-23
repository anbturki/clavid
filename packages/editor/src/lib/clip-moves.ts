import {
  CLIP_KIND,
  type Clip,
  clipEnd,
  freeId,
  type OpCall,
  type Timeline,
  type Track,
} from "clavid-engine/timeline";

/** What a drag holds: the whole clip, or one of its edges. */
export const CLIP_GRIPS = ["move", "start", "end"] as const;
export type ClipGrip = (typeof CLIP_GRIPS)[number];
export const CLIP_GRIP: { readonly [K in ClipGrip]: K } = {
  move: "move",
  start: "start",
  end: "end",
};

type Span = { start: number; end: number };

const spanOf = (clip: Clip): Span => ({ start: clip.start, end: clipEnd(clip) });
const overlap = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const trackHolding = (timeline: Timeline, clipId: string): Track | undefined =>
  timeline.tracks.find((track) => track.clips.some((clip) => clip.id === clipId));

export const clipOf = (timeline: Timeline, clipId: string): Clip | undefined =>
  trackHolding(timeline, clipId)?.clips.find((clip) => clip.id === clipId);

/** What a clip may not land on. Clips that already overlapped it, as in a crossfade, stay free to. */
const obstacles = (track: Track, clip: Clip): Span[] => {
  const own = track.clips.includes(clip);
  return track.clips
    .filter((other) => other.id !== clip.id)
    .map(spanOf)
    .filter((other) => !(own && overlap(other, spanOf(clip))));
};

/** The start nearest to `wanted` where `duration` frames fit between the taken spans. */
export const nearestFreeStart = (taken: readonly Span[], duration: number, wanted: number) => {
  const sorted = [...taken].sort((a, b) => a.start - b.start);
  const starts: number[] = [];
  let from = 0;
  for (const span of sorted) {
    if (span.start - from >= duration) starts.push(clamp(wanted, from, span.start - duration));
    from = Math.max(from, span.end);
  }
  starts.push(Math.max(wanted, from));
  return starts.reduce((best, start) =>
    Math.abs(start - wanted) < Math.abs(best - wanted) ? start : best,
  );
};

/** Sound stays with sound and pictures with pictures; a locked track takes nothing. */
export const accepts = (track: Track, clip: Clip) => {
  if (track.locked) return false;
  const sound = clip.kind === CLIP_KIND.audio;
  return track.clips.every((other) => (other.kind === CLIP_KIND.audio) === sound);
};

/** The frames a dragged edge sticks to: other clips' edges, the playhead and both ends of the video. */
export const snapPoints = (timeline: Timeline, clipId: string, playhead: number): number[] => {
  const edges = timeline.tracks
    .filter((track) => !track.hidden)
    .flatMap((track) => track.clips)
    .filter((clip) => clip.id !== clipId)
    .flatMap((clip) => [clip.start, clipEnd(clip)]);
  return [0, timeline.durationInFrames, playhead, ...edges];
};

/** How far to nudge so that one of `edges` lands on the closest point within `reach` frames. */
const snapBy = (edges: readonly number[], points: readonly number[], reach: number) =>
  edges
    .flatMap((edge) => points.map((point) => point - edge))
    .filter((delta) => Math.abs(delta) <= reach)
    .reduce<number | undefined>(
      (best, delta) => (best === undefined || Math.abs(delta) < Math.abs(best) ? delta : best),
      undefined,
    ) ?? 0;

export type ClipDrag = {
  timeline: Timeline;
  clip: Clip;
  grip: ClipGrip;
  /** How far the pointer went, in frames. */
  by: number;
  /** The track under the pointer. */
  trackId: string | undefined;
  points: readonly number[];
  /** How close, in frames, an edge has to be to stick; 0 turns sticking off. */
  reach: number;
};

const moveOps = ({ timeline, clip, by, trackId, points, reach }: ClipDrag): OpCall[] => {
  const from = trackHolding(timeline, clip.id);
  const over = timeline.tracks.find((track) => track.id === trackId);
  const track = over && accepts(over, clip) ? over : from;
  if (!track) return [];
  const loose = Math.max(0, clip.start + by);
  const stuck = loose + snapBy([loose, loose + clip.duration], points, reach);
  const start = nearestFreeStart(obstacles(track, clip), clip.duration, Math.max(0, stuck));
  if (start === clip.start && track === from) return [];
  return [{ op: "move_clip", input: { clipId: clip.id, start, trackId: track.id } }];
};

const trimOps = ({ timeline, clip, grip, by, points, reach }: ClipDrag): OpCall[] => {
  const track = trackHolding(timeline, clip.id);
  if (!track) return [];
  const others = obstacles(track, clip);
  const end = clipEnd(clip);
  if (grip === CLIP_GRIP.start) {
    const earliest = Math.max(0, ...others.map((o) => o.end).filter((at) => at <= clip.start));
    const loose = clip.start + by;
    const start = clamp(loose + snapBy([loose], points, reach), earliest, end - 1);
    if (start === clip.start) return [];
    return [{ op: "trim_clip_start", input: { clipId: clip.id, start } }];
  }
  const latest = Math.min(Infinity, ...others.map((o) => o.start).filter((at) => at >= end));
  const loose = end + by;
  const next = clamp(loose + snapBy([loose], points, reach), clip.start + 1, latest);
  if (next === end) return [];
  return [{ op: "set_clip_duration", input: { clipId: clip.id, duration: next - clip.start } }];
};

/** The edit a drag stands for; empty when it changes nothing. */
export const dragOps = (drag: ClipDrag): OpCall[] =>
  drag.grip === CLIP_GRIP.move ? moveOps(drag) : trimOps(drag);

/** A copy of the clip in the first free place after it, on the same track. */
export const duplicateOf = (timeline: Timeline, track: Track, clip: Clip) => {
  const end = clipEnd(clip);
  const start = nearestFreeStart(
    [{ start: 0, end }, ...track.clips.map(spanOf)],
    clip.duration,
    end,
  );
  const taken = new Set(timeline.tracks.flatMap((each) => each.clips.map((c) => c.id)));
  const copy: Clip = { ...clip, id: freeId(taken, clip.id), start };
  const op: OpCall = { op: "add_clip", input: { clip: copy, trackId: track.id } };
  return { id: copy.id, op };
};
