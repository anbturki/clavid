import type { MixSettings } from "clavid-engine/player";

const toggled = (ids: readonly string[], id: string) =>
  ids.includes(id) ? ids.filter((each) => each !== id) : [...ids, id];

export const muteTrack = (mix: MixSettings, track: string) => ({
  mutedTracks: toggled(mix.mutedTracks, track),
});

export const soloTrack = (mix: MixSettings, track: string) => ({
  soloTracks: toggled(mix.soloTracks, track),
});

/** Whether a track is heard: not muted, and soloed whenever anything is. */
export const audible = (mix: MixSettings, track: string) =>
  !mix.mutedTracks.includes(track) &&
  (mix.soloTracks.length === 0 || mix.soloTracks.includes(track));
