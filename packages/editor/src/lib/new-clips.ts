import {
  applyOps,
  CLIP_KIND,
  type Clip,
  type Cue,
  clipEnd,
  freeId,
  type OpCall,
  type Timeline,
  type Track,
} from "clavid-engine/timeline";
import type { MediaFile } from "./api";
import { accepts, nearestFreeStart } from "./clip-moves";
import type { TimelineSelection } from "./element-rows";

/** What can be added without a file. */
export const PIECES = ["title", "text", "rectangle", "circle", "background", "captions"] as const;
export type Piece = (typeof PIECES)[number];

export const PIECE_LABELS = {
  title: "Title",
  text: "Text",
  rectangle: "Rectangle",
  circle: "Circle",
  background: "Background",
  captions: "Captions",
} as const satisfies Record<Piece, string>;

/** Where a new clip goes; without a track it takes the top one with room, or a new one. */
export type Place = { frame: number; trackId?: string };
export type Added = { ops: OpCall[]; selection: TimelineSelection };

const PIECE_SECONDS = 3;
const PICTURE_SECONDS = 5;
const CAPTION_SECONDS = 2;
const BOX_COLOUR = { token: "accent" };
const TEXT_COLOUR = { token: "foreground" };
const BACKGROUND_COLOUR = { token: "background" };
const FIRST_CAPTIONS = ["Your first caption", "Your second caption"];

type Unplaced = { clip: Clip; element?: string; ops: OpCall[] };

const isSound = (clip: Clip) => clip.kind === CLIP_KIND.audio;
const soundTrack = (track: Track) => track.clips.length > 0 && track.clips.every(isSound);

export const clipIdFor = (timeline: Timeline, base: string) =>
  freeId(new Set(timeline.tracks.flatMap((track) => track.clips.map((clip) => clip.id))), base);

const spans = (track: Track) =>
  track.clips.map((clip) => ({ start: clip.start, end: clipEnd(clip) }));

const hasRoom = (track: Track, clip: Clip) =>
  accepts(track, clip) && nearestFreeStart(spans(track), clip.duration, clip.start) === clip.start;

/** New pictures go in front of everything else, so they are never added unseen. */
export const trackWithRoom = (timeline: Timeline, clip: Clip) => {
  if (isSound(clip))
    return timeline.tracks.find((track) => soundTrack(track) && hasRoom(track, clip));
  const front = timeline.tracks.filter((track) => !soundTrack(track)).at(-1);
  return front && !front.hidden && hasRoom(front, clip) ? front : undefined;
};

const placed = (timeline: Timeline, { clip, element, ops }: Unplaced, place: Place): Added => {
  const selection = { clip: clip.id, element };
  const wanted = timeline.tracks.find((track) => track.id === place.trackId);
  if (wanted && accepts(wanted, clip)) {
    const start = nearestFreeStart(spans(wanted), clip.duration, place.frame);
    const input = { clip: { ...clip, start }, trackId: wanted.id };
    return { ops: [...ops, { op: "add_clip", input }], selection };
  }
  const here = { ...clip, start: place.frame };
  const trackId = trackWithRoom(timeline, here)?.id;
  return { ops: [...ops, { op: "add_clip", input: { clip: here, trackId } }], selection };
};

/** A copy of a clip at `place`, on its own track when there is room. */
export const pastedClip = (timeline: Timeline, clip: Clip, place: Place): Added =>
  placed(timeline, { clip: { ...clip, id: clipIdFor(timeline, clip.id) }, ops: [] }, place);

/** A composition holding one layer, so all of the layer's settings can be changed by hand. */
const layerClip = (
  timeline: Timeline,
  piece: Piece,
  layer: { primitive: "text" | "shape"; geometry?: "box" | "ellipse"; props: object },
): Unplaced => {
  const name = PIECE_LABELS[piece];
  const clip: Clip = {
    id: clipIdFor(timeline, piece),
    kind: CLIP_KIND.composition,
    label: name,
    start: 0,
    duration: Math.round(PIECE_SECONDS * timeline.fps),
    elements: [{ id: piece, name, ...layer, props: { ...layer.props } }],
  };
  return { clip, element: piece, ops: [] };
};

const centred = ({ width, height }: Timeline, w: number, h: number) => ({
  x: Math.round((width - w) / 2),
  y: Math.round((height - h) / 2),
  width: Math.round(w),
  height: Math.round(h),
});

const wordsLayer = (timeline: Timeline, piece: Piece, size: number, fontWeight: number) => {
  const fontSize = Math.round(Math.min(timeline.width, timeline.height) * size);
  const box = centred(timeline, timeline.width * 0.8, fontSize * 3);
  const text = piece === "title" ? "Your title" : "Your text";
  return layerClip(timeline, piece, {
    primitive: "text",
    props: {
      ...box,
      text,
      fontSize,
      fontWeight,
      color: TEXT_COLOUR,
      font: { token: piece === "title" ? "fontHeading" : "fontBody" },
    },
  });
};

const captionClip = (timeline: Timeline, cues: Cue[], label?: string): Unplaced => {
  const seconds = Math.max(...cues.map((cue) => cue.end));
  const clip: Clip = {
    id: clipIdFor(timeline, "captions"),
    kind: CLIP_KIND.subtitle,
    label,
    start: 0,
    duration: Math.max(1, Math.ceil(seconds * timeline.fps)),
    cues,
  };
  return { clip, ops: [] };
};

const backgroundOps = (timeline: Timeline): Added => {
  const trackId = freeId(new Set(timeline.tracks.map((track) => track.id)), "background");
  const clip: Clip = {
    id: clipIdFor(timeline, "background"),
    kind: CLIP_KIND.composition,
    label: PIECE_LABELS.background,
    start: 0,
    duration: timeline.durationInFrames,
    elements: [
      {
        id: "background",
        name: PIECE_LABELS.background,
        primitive: "shape",
        geometry: "box",
        props: { width: timeline.width, height: timeline.height, fill: BACKGROUND_COLOUR },
      },
    ],
  };
  return {
    ops: [
      { op: "add_track", input: { trackId, index: 0 } },
      { op: "add_clip", input: { clip, trackId } },
    ],
    selection: { clip: clip.id },
  };
};

export const addPiece = (timeline: Timeline, piece: Piece, place: Place): Added => {
  const short = Math.min(timeline.width, timeline.height);
  switch (piece) {
    case "title":
      return placed(timeline, wordsLayer(timeline, piece, 0.11, 700), place);
    case "text":
      return placed(timeline, wordsLayer(timeline, piece, 0.05, 500), place);
    case "rectangle": {
      const props = { ...centred(timeline, short * 0.6, short * 0.35), fill: BOX_COLOUR };
      const layer = { primitive: "shape", geometry: "box", props } as const;
      return placed(timeline, layerClip(timeline, piece, layer), place);
    }
    case "circle": {
      const props = { ...centred(timeline, short * 0.4, short * 0.4), fill: BOX_COLOUR };
      const layer = { primitive: "shape", geometry: "ellipse", props } as const;
      return placed(timeline, layerClip(timeline, piece, layer), place);
    }
    case "background":
      return backgroundOps(timeline);
    case "captions": {
      const cues = FIRST_CAPTIONS.map((text, i) => ({
        start: i * CAPTION_SECONDS,
        end: (i + 1) * CAPTION_SECONDS,
        text,
      }));
      return placed(timeline, captionClip(timeline, cues), place);
    }
  }
};

const baseName = (src: string) =>
  src
    .split("/")
    .pop()
    ?.replace(/\.[^.]+$/, "") ?? src;

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "") || "file";

export const assetFor = (timeline: Timeline, src: string) => {
  const known = Object.entries(timeline.assets).find(([, asset]) => asset.src === src);
  if (known) return { asset: known[0], ops: [] };
  const asset = freeId(new Set(Object.keys(timeline.assets)), slug(baseName(src)));
  const op: OpCall = { op: "set_asset", input: { assetId: asset, src } };
  return { asset, ops: [op] };
};

/** The whole picture at the largest size that fits; undefined when it fills the video or its size is unknown. */
const fittedBox = (timeline: Timeline, { width, height }: MediaFile) => {
  if (!width || !height) return undefined;
  const scale = Math.min(timeline.width / width, timeline.height / height);
  const box = centred(timeline, width * scale, height * scale);
  const fills = box.width === timeline.width && box.height === timeline.height;
  return fills ? undefined : box;
};

/** Sound stops with the pictures instead of leaving a dark ending; dragging its edge plays more. */
const soundLength = (timeline: Timeline, frames: number, from: number) => {
  const picturesEnd = Math.max(
    0,
    ...timeline.tracks.flatMap((track) => track.clips.filter((c) => !isSound(c)).map(clipEnd)),
  );
  return picturesEnd > from ? Math.min(frames, picturesEnd - from) : frames;
};

export type FileToAdd = { file: MediaFile; cues?: Cue[] };

const fileClip = (timeline: Timeline, { file, cues }: FileToAdd, from: number): Unplaced => {
  const id = clipIdFor(timeline, slug(baseName(file.src)));
  if (file.kind === "captions") return captionClip(timeline, cues ?? [], baseName(file.src));
  const { asset, ops } = assetFor(timeline, file.src);
  const frames = Math.max(1, Math.floor((file.seconds ?? PICTURE_SECONDS) * timeline.fps));
  const base = { id, start: 0, duration: frames, asset };
  switch (file.kind) {
    case "audio": {
      const duration = soundLength(timeline, frames, from);
      return { clip: { ...base, kind: CLIP_KIND.audio, duration }, ops };
    }
    case "video": {
      const box = fittedBox(timeline, file);
      return { clip: { ...base, kind: CLIP_KIND.video, fit: "contain", box }, ops };
    }
    case "image": {
      const box = fittedBox(timeline, file);
      const duration = Math.round(PICTURE_SECONDS * timeline.fps);
      return { clip: { ...base, kind: CLIP_KIND.image, duration, fit: "contain", box }, ops };
    }
  }
};

/** Pictures and clips one after another, sound and captions from the first frame; one edit, so one undo. */
export const addFiles = (timeline: Timeline, files: readonly FileToAdd[], place: Place) => {
  let now = timeline;
  let next = place.frame;
  const ops: OpCall[] = [];
  let selection: TimelineSelection | undefined;
  for (const file of files) {
    const visual = file.file.kind === "image" || file.file.kind === "video";
    const frame = visual ? next : place.frame;
    const unplaced = fileClip(now, file, frame);
    const added = placed(now, unplaced, { ...place, frame });
    now = applyOps(now, added.ops).timeline;
    if (visual) next = frame + unplaced.clip.duration;
    ops.push(...added.ops);
    selection = added.selection;
  }
  return { ops, selection };
};
