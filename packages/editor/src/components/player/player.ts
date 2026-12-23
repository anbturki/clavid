import type { AudioState, MixSettings, PlaybackSpeed } from "clavid-engine/player";
import type { RefCallback, RefObject } from "react";
import type { FrameStore } from "./frame-store";

export const PREVIEW_PROBLEM = "Part of this video can't be shown right now.";

export type PlayerView = {
  ready: boolean;
  playing: boolean;
  error?: string;
  audio?: AudioState;
};

/** Where the engine draws: the preview page in a frame, or straight in this page. */
export const PLAYER_SURFACES = ["frame", "embed"] as const;
export type PlayerSurfaceKind = (typeof PLAYER_SURFACES)[number];
export const PLAYER_SURFACE = {
  frame: "frame",
  embed: "embed",
} as const satisfies { readonly [K in PlayerSurfaceKind]: K };

export type PlayerSurface =
  | { kind: typeof PLAYER_SURFACE.frame; ref: RefObject<HTMLIFrameElement | null> }
  | { kind: typeof PLAYER_SURFACE.embed; ref: RefCallback<HTMLDivElement> };

/** What the stage, transport and timeline drive, whichever surface the engine draws on. */
export type Player = {
  surface: PlayerSurface;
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
