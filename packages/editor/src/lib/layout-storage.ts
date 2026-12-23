import type { LayoutStorage } from "react-resizable-panels";

const PREFIX = "clavid.layout.";

const storage = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

/** Panel sizes per browser; private windows and blocked storage fall back to the defaults. */
export const layoutStorage: LayoutStorage = {
  getItem: (key) => {
    try {
      return storage()?.getItem(PREFIX + key) ?? null;
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      storage()?.setItem(PREFIX + key, value);
    } catch {
      return;
    }
  },
};

export const clearLayouts = () => {
  const store = storage();
  if (!store) return;
  try {
    for (const key of Object.keys(store).filter((k) => k.startsWith(PREFIX))) store.removeItem(key);
  } catch {
    return;
  }
};
