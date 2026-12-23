import { useSyncExternalStore } from "react";

export const EDITOR_THEMES = ["dark", "light"] as const;
export type EditorTheme = (typeof EDITOR_THEMES)[number];
export const EDITOR_THEME = { dark: "dark", light: "light" } as const satisfies {
  readonly [K in EditorTheme]: K;
};

const KEY = "clavid.editor-theme";
const DEFAULT_THEME: EditorTheme = EDITOR_THEME.dark;
const listeners = new Set<() => void>();

const isEditorTheme = (value: string | null): value is EditorTheme =>
  EDITOR_THEMES.some((theme) => theme === value);

const read = (): EditorTheme => {
  try {
    const stored = window.localStorage.getItem(KEY);
    return isEditorTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The light or dark choice, remembered by this browser. */
export const useEditorTheme = () => useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);

export const setEditorTheme = (theme: EditorTheme) => {
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // Private windows can refuse storage; the choice then lasts until the page closes.
  }
  for (const listener of listeners) listener();
};
