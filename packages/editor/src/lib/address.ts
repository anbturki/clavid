import { useMemo, useSyncExternalStore } from "react";

/** Everything the address bar remembers, so a reload or a shared link opens the same view. */
const PARAMS = [
  "video",
  "clip",
  "layer",
  "panel",
  "export",
  "preview",
  "new",
  "rename",
  "keys",
  "save-scene",
  "use-scene",
  "save-look",
] as const;
export type Param = (typeof PARAMS)[number];
export type Address = Partial<Record<Param, string>>;

const CHANGED = "clavid:address";
/** Marks the history steps this page made, so closing can go back over them. */
const OPENED = { opened: true };
/** The value of a parameter that only says "this is open". */
export const OPEN = "1";

const subscribe = (listener: () => void) => {
  window.addEventListener("popstate", listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(CHANGED, listener);
  };
};

const search = () => window.location.search;

const parse = (text: string): Address => {
  const params = new URLSearchParams(text);
  return Object.fromEntries(
    PARAMS.flatMap((param) => {
      const value = params.get(param);
      return value === null ? [] : [[param, value]];
    }),
  );
};

export const useAddress = (): Address => {
  const text = useSyncExternalStore(subscribe, search);
  return useMemo(() => parse(text), [text]);
};

const changed = (change: Address) => {
  const params = new URLSearchParams(search());
  for (const param of PARAMS) {
    if (!(param in change)) continue;
    const value = change[param];
    if (value === undefined) params.delete(param);
    else params.set(param, value);
  }
  const text = params.toString();
  return text === "" ? "/" : `/?${text}`;
};

const announce = () => window.dispatchEvent(new Event(CHANGED));

/** Opens something: Back closes it again. */
export const openAddress = (change: Address) => {
  window.history.pushState(OPENED, "", changed(change));
  announce();
};

/** Follows a choice inside the page without a step in the browser's history; an undefined value is removed. */
export const updateAddress = (change: Address) => {
  window.history.replaceState(window.history.state, "", changed(change));
  announce();
};

/** Closes what `openAddress` opened: one step back, or in place when the page was loaded with it open. */
export const closeAddress = (change: Address) => {
  if (window.history.state === null) updateAddress(change);
  else window.history.back();
};

export const videoAddress = (name: string) => `/?${new URLSearchParams({ video: name })}`;
