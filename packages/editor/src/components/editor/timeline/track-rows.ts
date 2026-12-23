import { CLIP_KIND, type Timeline, type Track } from "clavid-engine/timeline";
import { clipLabel } from "./clip-pill";

export type TrackRow = { track: Track; badge: string; name: string; sound: boolean };

const SCENES = "Compositions";
const PICTURE = "Video";
const SOUND = "Audio";

const carriesOnlySound = (track: Track) =>
  track.clips.length > 0 && track.clips.every((clip) => clip.kind === CLIP_KIND.audio);

const carriesOnlyScenes = (track: Track) =>
  track.clips.length > 0 && track.clips.every((clip) => clip.kind === CLIP_KIND.composition);

const pictureName = (track: Track) => (carriesOnlyScenes(track) ? SCENES : PICTURE);

const soundName = (track: Track, timeline: Timeline) => {
  const [first] = track.clips;
  return first ? clipLabel(first, timeline) : SOUND;
};

/**
 * Picture tracks first, top layer drawn first and numbered from the bottom
 * (V1 is the lowest), then sound tracks numbered down (A1 first), as editors do.
 */
export const trackRows = (timeline: Timeline): TrackRow[] => {
  const pictures = timeline.tracks.filter((track) => !carriesOnlySound(track));
  const sounds = timeline.tracks.filter(carriesOnlySound);
  return [
    ...pictures
      .map((track, i) => ({ track, badge: `V${i + 1}`, name: pictureName(track), sound: false }))
      .reverse(),
    ...sounds.map((track, i) => ({
      track,
      badge: `A${i + 1}`,
      name: soundName(track, timeline),
      sound: true,
    })),
  ];
};
