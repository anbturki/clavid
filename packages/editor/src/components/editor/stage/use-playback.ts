import type { Timeline } from "clavid-engine/timeline";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "@/components/player/player";
import { type EditDirection, editPoints, nextEdit } from "@/lib/edit-points";

const KEYS = {
  play: " ",
  back: "ArrowLeft",
  forward: "ArrowRight",
  start: "Home",
  end: "End",
  previousEdit: "ArrowUp",
  nextEdit: "ArrowDown",
} as const;

const DEFAULT_FPS = 30;
const NO_POINTS: readonly number[] = [];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]");

/** Transport for the editor's preview: frame steps, jumps between edits, loop and the keys editors use for them. */
export const usePlayback = (
  player: Player,
  timeline: Timeline | undefined,
  keysEnabled: boolean,
  /** The keyframes Shift+Up and Shift+Down jump between. */
  keyframes: readonly number[] = NO_POINTS,
) => {
  const [loop, setLoop] = useState(false);
  const fps = timeline?.fps ?? DEFAULT_FPS;
  const last = Math.max(0, (timeline?.durationInFrames ?? 0) - 1);
  const points = useMemo(() => (timeline ? editPoints(timeline) : NO_POINTS), [timeline]);
  const { playing } = player.view;
  const frame = () => player.frames.get();

  const go = (to: number) => player.seek(Math.min(last, Math.max(0, Math.round(to))));
  const toggle = () => (playing ? player.pause() : player.play());
  const step = (frames: number) => {
    player.pause();
    go(frame() + frames);
  };
  const actions = {
    toggle,
    step,
    toStart: () => go(0),
    toEnd: () => go(last),
    toEdit: (direction: EditDirection) => {
      player.pause();
      go(nextEdit(points, frame(), direction));
    },
    toKeyframe: (direction: EditDirection) => {
      player.pause();
      go(nextEdit(keyframes, frame(), direction));
    },
  };

  const wasPlaying = useRef(false);
  useEffect(() => {
    const reachedEnd = wasPlaying.current && !playing && player.frames.get() >= last;
    wasPlaying.current = playing;
    if (!loop || !reachedEnd) return;
    player.seek(0);
    player.play();
  }, [loop, playing, last, player]);

  const latest = useRef(actions);
  latest.current = actions;
  useEffect(() => {
    if (!keysEnabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const second = Math.round(fps);
      const run = latest.current;
      switch (e.key) {
        case KEYS.play:
          run.toggle();
          break;
        case KEYS.back:
          run.step(e.shiftKey ? -second : -1);
          break;
        case KEYS.forward:
          run.step(e.shiftKey ? second : 1);
          break;
        case KEYS.start:
          run.toStart();
          break;
        case KEYS.end:
          run.toEnd();
          break;
        case KEYS.previousEdit:
          if (e.shiftKey) run.toKeyframe(-1);
          else run.toEdit(-1);
          break;
        case KEYS.nextEdit:
          if (e.shiftKey) run.toKeyframe(1);
          else run.toEdit(1);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keysEnabled, fps]);

  return { ...actions, loop, setLoop };
};

export type Playback = ReturnType<typeof usePlayback>;
