import {
  AUDIO,
  DEFAULT_MIX,
  ERROR,
  KEY,
  LOAD,
  MIX,
  type MixSettings,
  NORMAL_SPEED,
  PAUSE,
  PLAY,
  PLAYER_EVENTS,
  type PlaybackSpeed,
  type PlayerCommand,
  type PlayerEvent,
  READY,
  SEEK,
  SPEED,
  STATE,
} from "clavid-engine/player";
import type { Timeline } from "clavid-engine/timeline";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCaptioned } from "@/lib/use-captioned";
import { createFrameStore } from "./frame-store";
import { PLAYER_SURFACE, type Player, type PlayerView, PREVIEW_PROBLEM } from "./player";

const isPlayerEvent = (data: unknown): data is PlayerEvent =>
  typeof data === "object" &&
  data !== null &&
  "type" in data &&
  PLAYER_EVENTS.some((e) => e === data.type);

const JUMP_MS = 400;
/** Where the playhead was last sent, until the preview says it is there. */
type Jump = { frame: number; at: number } | undefined;

/** The preview still answering an earlier jump; taking that frame would undo a quick second press. */
const isLate = (jump: Jump, { frame, playing }: { frame: number; playing: boolean }) =>
  jump !== undefined && !playing && frame !== jump.frame && performance.now() - jump.at < JUMP_MS;

/** Drives the engine's preview page in an iframe: loads the timeline once ready, and mirrors its frame and play state. */
export const usePlayer = (video: Timeline | undefined, autoplay = false): Player => {
  const timeline = useCaptioned(video);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [view, setView] = useState<PlayerView>({ ready: false, playing: false });
  const [frames] = useState(createFrameStore);
  const jump = useRef<Jump>(undefined);
  const [speed, setSpeed] = useState<PlaybackSpeed>(NORMAL_SPEED);
  const [mix, setMix] = useState<MixSettings>(DEFAULT_MIX);

  const send = useCallback((command: PlayerCommand) => {
    frameRef.current?.contentWindow?.postMessage(command, window.location.origin);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frameRef.current?.contentWindow ||
        !isPlayerEvent(event.data)
      )
        return;
      const message = event.data;
      switch (message.type) {
        case READY:
          setView((v) => ({ ...v, ready: true }));
          break;
        case STATE: {
          const { playing } = message;
          if (!isLate(jump.current, message)) {
            jump.current = undefined;
            frames.set(message.frame);
          }
          setView((v) =>
            v.playing === playing && v.error === undefined
              ? v
              : { ...v, playing, error: undefined },
          );
          break;
        }
        case ERROR:
          setView((v) => ({ ...v, error: PREVIEW_PROBLEM }));
          break;
        case AUDIO:
          setView((v) => ({ ...v, audio: message.state }));
          break;
        case KEY:
          window.dispatchEvent(
            new KeyboardEvent("keydown", { ...message.keydown, cancelable: true }),
          );
          break;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frames]);

  const latest = useRef(view);
  latest.current = view;
  const loaded = useRef(false);

  /** The first load may autoplay; later loads are edits, so they keep the playhead and play state. */
  useEffect(() => {
    if (!view.ready || !timeline) return;
    const first = !loaded.current;
    const resume = first
      ? { autoplay, frame: 0 }
      : { autoplay: latest.current.playing, frame: frames.get() };
    send({ type: LOAD, timeline, ...resume });
    loaded.current = true;
  }, [view.ready, timeline, autoplay, send, frames]);

  useEffect(() => {
    if (view.ready) send({ type: SPEED, speed });
  }, [view.ready, speed, send]);

  useEffect(() => {
    if (view.ready) send({ type: MIX, mix });
  }, [view.ready, mix, send]);

  return {
    surface: { kind: PLAYER_SURFACE.frame, ref: frameRef },
    view,
    frames,
    speed,
    setSpeed,
    seek: (frame: number) => {
      if (view.ready) {
        jump.current = { frame, at: performance.now() };
        frames.set(frame);
      }
      send({ type: SEEK, frame });
    },
    play: () => send({ type: PLAY }),
    pause: () => send({ type: PAUSE }),
    mix,
    updateMix: (change: Partial<MixSettings>) => setMix((current) => ({ ...current, ...change })),
  };
};
