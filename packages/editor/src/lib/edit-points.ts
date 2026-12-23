type Span = { start: number; duration: number };
type Cuts = {
  durationInFrames: number;
  tracks: readonly { hidden?: boolean; clips: readonly Span[] }[];
};

/** Where anything starts or ends on a shown track, plus both ends of the video: the frames editors jump between. */
export const editPoints = (timeline: Cuts): number[] => {
  const last = Math.max(0, timeline.durationInFrames - 1);
  const frames = timeline.tracks
    .filter((track) => !track.hidden)
    .flatMap((track) => track.clips.flatMap((clip) => [clip.start, clip.start + clip.duration]))
    .map((frame) => Math.min(last, Math.max(0, frame)));
  return [...new Set([0, last, ...frames])].sort((a, b) => a - b);
};

export const EDIT_DIRECTIONS = [-1, 1] as const;
export type EditDirection = (typeof EDIT_DIRECTIONS)[number];

/** The nearest edit point after (1) or before (-1) the playhead; where it is when there is none. */
export const nextEdit = (points: readonly number[], frame: number, direction: EditDirection) => {
  if (direction === 1) return points.find((point) => point > frame) ?? frame;
  return points.findLast((point) => point < frame) ?? frame;
};
