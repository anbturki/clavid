import { useSyncExternalStore } from "react";

const SERVER_MATCHES = false;

/** Whether a CSS media query matches right now, updated as the window changes. Server renders assume it does not match. */
export const useMediaQuery = (query: string) =>
  useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => SERVER_MATCHES,
  );
