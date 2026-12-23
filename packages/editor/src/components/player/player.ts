import type { AudioState, MixSettings, PlaybackSpeed } from "clavid-engine/player";
import type { RefObject } from "react";
import type { FrameStore } from "./frame-store";

export const PREVIEW_PROBLEM = "Part of this video can't be shown right now.";

export type PlayerView = {
  ready: boolean;
  playing: boolean;
  error?: string;
  audio?: AudioState;
};

/** What the stage, transport and timeline drive; the engine draws in the preview page behind `surface`. */
export type Player = {
  surface: RefObject<HTMLIFrameElement | null>;
  view: PlayerView;
  /** The playhead; read it with `useFrame` or `useFrameSelector` so a frame change re-renders only those readers. */
  frames: FrameStore;
  speed: PlaybackSpeed;
  setSpeed: (speed: PlaybackSpeed) => void;
  seek: (frame: number) => void;
  play: () => void;
  pause: () => void;
  mix: MixSettings;
  /** Changes part of the mix (master or per track) and keeps the rest. */
  updateMix: (change: Partial<MixSettings>) => void;
};
