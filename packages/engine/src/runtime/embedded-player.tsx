import type React from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import type { EasingLibrary, Timeline } from "../timeline";
import { AudioEngineContext } from "./audio-context";
import { createAudioEngine } from "./audio-engine";
import { setPageMode } from "./environment";
import { type AssetSources, previewMedia, RENDER_MODES, remoteAssetIds } from "./media-context";
import { Playback } from "./playback";
import {
  AUDIO_STATES,
  type AudioState,
  DEFAULT_MIX,
  type MixSettings,
  NORMAL_SPEED,
  type PlaybackSpeed,
} from "./player-protocol";

const [, PREVIEW] = RENDER_MODES;
const [, SUSPENDED] = AUDIO_STATES;

/** What the page shows around the stage. `blockedAssets`: assets from other sites, which this player does not load. */
export type EmbeddedPlayerState = {
  frame: number;
  playing: boolean;
  durationInFrames: number;
  fps: number;
  muted: boolean;
  audio: AudioState;
  blockedAssets: string[];
  error?: string;
};

/** `base`: the address in front of `/media/<file>` for this video's files. `sources`: the files' own addresses, used instead of `base`. */
export type EmbeddedPlayerLoad = {
  timeline: Timeline;
  easings?: EasingLibrary;
  base?: string;
  sources?: AssetSources;
  frame?: number;
  autoplay?: boolean;
};

export type EmbeddedPlayerHandle = {
  load(input: EmbeddedPlayerLoad): void;
  setBase(base: string): void;
  seek(frame: number): void;
  play(): void;
  pause(): void;
  /** Call from a click handler: browsers only start sound close to a gesture. */
  setMuted(muted: boolean): void;
  /** The full mix (master and per track); a page with its own volume controls uses this instead of `setMuted`. */
  setMix(mix: MixSettings): void;
  setSpeed(speed: PlaybackSpeed): void;
  onState(listener: (state: EmbeddedPlayerState) => void): () => void;
  destroy(): void;
};

type Shown = {
  timeline: Timeline | null;
  easings?: EasingLibrary;
  base: string;
  sources?: AssetSources;
  loadCount: number;
  state: EmbeddedPlayerState;
};

const clamp = (frame: number, timeline: Timeline) =>
  Math.max(0, Math.min(Math.floor(frame), timeline.durationInFrames - 1));

/** Scale that fits a width x height canvas inside `element`'s layout box, so a host that scales the player with a CSS transform is not scaled twice. */
const fitScale = (element: HTMLElement, width: number, height: number) =>
  Math.min(element.clientWidth / width, element.clientHeight / height) || 0;

const useBoxFit = (element: HTMLElement, width: number, height: number) => {
  const [scale, setScale] = useState(() => fitScale(element, width, height));
  useEffect(() => {
    const observer = new ResizeObserver(() => setScale(fitScale(element, width, height)));
    observer.observe(element);
    setScale(fitScale(element, width, height));
    return () => observer.disconnect();
  }, [element, width, height]);
  return scale;
};

/** Plays a timeline inside an element of any page: the same stage as the preview, with media from `base` and the controls left to the page. */
export const mountEmbeddedPlayer = (root: HTMLElement): EmbeddedPlayerHandle => {
  setPageMode(PREVIEW);
  let shown: Shown = {
    timeline: null,
    base: "",
    loadCount: 0,
    state: {
      frame: 0,
      playing: false,
      durationInFrames: 1,
      fps: 30,
      muted: true,
      audio: SUSPENDED,
      blockedAssets: [],
    },
  };
  let jumped = true;
  let clock = { startedAt: 0, fromFrame: 0 };
  let speed: PlaybackSpeed = NORMAL_SPEED;
  const listeners = new Set<(state: EmbeddedPlayerState) => void>();
  const renderers = new Set<() => void>();

  const mediaFor = (timeline: Timeline, playing: boolean) =>
    previewMedia(timeline, playing, {
      base: shown.base,
      sources: shown.sources,
      allowRemote: false,
    });
  const audio = createAudioEngine(
    (timeline, id) => mediaFor(timeline, false).asset(id),
    (state) => update({ state: { ...shown.state, audio: state } }),
  );
  audio.setMix({ ...DEFAULT_MIX, masterMuted: true });

  function update(next: Partial<Shown>) {
    shown = { ...shown, ...next };
    for (const render of renderers) render();
    for (const listener of listeners) listener(shown.state);
    if (!shown.timeline) return;
    audio.sync(shown.timeline, shown.state.frame, shown.state.playing, jumped);
    jumped = false;
  }

  const setState = (state: Partial<EmbeddedPlayerState>) =>
    update({ state: { ...shown.state, ...state } });

  const restart = (frame: number) => {
    clock = { startedAt: performance.now(), fromFrame: frame };
    jumped = true;
  };

  let frameRequest = 0;
  const tick = (now: number) => {
    const { timeline, state } = shown;
    if (state.playing && timeline) {
      const elapsed = ((now - clock.startedAt) / 1000) * timeline.fps * speed;
      const frame = Math.floor(clock.fromFrame + elapsed) % timeline.durationInFrames;
      if (frame < state.frame) jumped = true;
      if (frame !== state.frame) setState({ frame });
    }
    frameRequest = requestAnimationFrame(tick);
  };
  frameRequest = requestAnimationFrame(tick);

  const unlock = () => audio.unlock();
  root.addEventListener("pointerdown", unlock);

  const subscribe = (render: () => void) => {
    renderers.add(render);
    return () => renderers.delete(render);
  };

  const Player: React.FC = () => {
    const current = useSyncExternalStore(subscribe, () => shown);
    const scale = useBoxFit(root, current.timeline?.width ?? 1, current.timeline?.height ?? 1);
    if (!current.timeline) return null;
    return (
      <Playback
        timeline={current.timeline}
        frame={current.state.frame}
        scale={scale}
        media={mediaFor(current.timeline, current.state.playing)}
        loadCount={current.loadCount}
        easings={current.easings}
        onError={(error) => setState({ error })}
      />
    );
  };

  const reactRoot = createRoot(root);
  reactRoot.render(
    <AudioEngineContext.Provider value={audio}>
      <Player />
    </AudioEngineContext.Provider>,
  );

  return {
    load: ({ timeline, easings, base = "", sources, frame, autoplay }) => {
      const at = clamp(frame ?? shown.state.frame, timeline);
      const playing = autoplay ?? shown.state.playing;
      restart(at);
      update({
        timeline,
        easings,
        base,
        sources,
        loadCount: shown.loadCount + 1,
        state: {
          ...shown.state,
          frame: at,
          playing,
          durationInFrames: timeline.durationInFrames,
          fps: timeline.fps,
          blockedAssets: remoteAssetIds(timeline),
          error: undefined,
        },
      });
    },
    setBase: (base) => update({ base }),
    seek: (frame) => {
      if (!shown.timeline) return;
      const at = clamp(frame, shown.timeline);
      restart(at);
      setState({ frame: at });
    },
    play: () => {
      unlock();
      restart(shown.state.frame);
      setState({ playing: true });
    },
    pause: () => setState({ playing: false }),
    setMuted: (muted) => {
      if (!muted) unlock();
      audio.setMix({ ...DEFAULT_MIX, masterMuted: muted });
      setState({ muted });
    },
    setMix: (mix) => {
      if (!mix.masterMuted) unlock();
      audio.setMix(mix);
      setState({ muted: mix.masterMuted });
    },
    setSpeed: (next) => {
      restart(shown.state.frame);
      speed = next;
    },
    onState: (listener) => {
      listeners.add(listener);
      listener(shown.state);
      return () => listeners.delete(listener);
    },
    destroy: () => {
      cancelAnimationFrame(frameRequest);
      root.removeEventListener("pointerdown", unlock);
      listeners.clear();
      setState({ playing: false });
      reactRoot.unmount();
    },
  };
};
