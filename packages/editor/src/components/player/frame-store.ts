import { useSyncExternalStore } from "react";

/** The playhead, outside React state: it changes every animation frame, so only what reads it re-renders. */
export type FrameStore = {
  get: () => number;
  set: (frame: number) => void;
  subscribe: (listener: () => void) => () => void;
};

export const createFrameStore = (start = 0): FrameStore => {
  let frame = start;
  const listeners = new Set<() => void>();
  return {
    get: () => frame,
    set: (next) => {
      if (next === frame) return;
      frame = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

/** The current frame; re-renders on every change. Use `useFrameSelector` when only something derived from it matters. */
export const useFrame = (store: FrameStore) =>
  useSyncExternalStore(store.subscribe, store.get, store.get);

/** Re-renders only when `select(frame)` changes, e.g. whether a layer is on screen. `select` must return a primitive. */
export const useFrameSelector = <T extends string | number | boolean | undefined>(
  store: FrameStore,
  select: (frame: number) => T,
) => {
  const read = () => select(store.get());
  return useSyncExternalStore(store.subscribe, read, read);
};
