import { useEffect, useRef } from "react";
import type { Player } from "@/components/player/player";
import type { ClipActions } from "./use-clip-actions";

const PLAY_KEY = " ";
const UNDO_KEY = "z";
const SPLIT_KEY = "s";
const DUPLICATE_KEY = "d";
const COPY_KEY = "c";
const PASTE_KEY = "v";
const CLOSE_KEY = "Escape";
const HELP_KEY = "?";
const DELETE_KEYS: readonly string[] = ["Delete", "Backspace"];
const TYPING = "input, textarea, [contenteditable]";

const isTyping = (event: KeyboardEvent) =>
  event.target instanceof HTMLElement && event.target.closest(TYPING) !== null;

const useKey = (onKey: (event: KeyboardEvent) => void) => {
  const latest = useRef(onKey);
  latest.current = onKey;
  useEffect(() => {
    const listener = (event: KeyboardEvent) => latest.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
};

/** Space plays and pauses, unless the person is typing somewhere. */
export const useSpaceToPlay = (player: Player) =>
  useKey((event) => {
    if (event.key !== PLAY_KEY || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTyping(event)) return;
    event.preventDefault();
    if (player.view.playing) player.pause();
    else player.play();
  });

/** Ctrl or Cmd and Z undoes, with Shift it redoes; inside a text field the keys keep working on the text. */
export const useUndoKeys = (undo: () => void, redo: () => void) =>
  useKey((event) => {
    if (event.key.toLowerCase() !== UNDO_KEY || !(event.metaKey || event.ctrlKey)) return;
    if (isTyping(event)) return;
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
  });

const hasMarkedText = () => (window.getSelection()?.toString() ?? "") !== "";

/** Ctrl or Cmd with C, V or D; false when the browser should keep the key. */
const withCommand = (key: string, actions: ClipActions) => {
  switch (key) {
    case DUPLICATE_KEY:
      void actions.duplicate();
      return true;
    case COPY_KEY:
      return !hasMarkedText() && actions.copy();
    case PASTE_KEY:
      void actions.paste();
      return true;
    default:
      return false;
  }
};

/** S splits, Delete removes (with Shift the gap closes too), Escape picks nothing; Ctrl or Cmd with C, V and D copy. */
export const useClipKeys = (actions: ClipActions, enabled: boolean) =>
  useKey((event) => {
    if (!enabled || event.altKey || isTyping(event)) return;
    const command = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    if (command) {
      if (withCommand(key, actions)) event.preventDefault();
      return;
    }
    if (event.key === CLOSE_KEY && !event.defaultPrevented) actions.deselect();
    else if (key === SPLIT_KEY) actions.split();
    else if (DELETE_KEYS.includes(event.key) && event.shiftKey) actions.removeAndClose();
    else if (DELETE_KEYS.includes(event.key)) actions.remove();
    else return;
    event.preventDefault();
  });

/** The question mark shows every shortcut. */
export const useHelpKey = (show: () => void, enabled: boolean) =>
  useKey((event) => {
    if (!enabled || event.key !== HELP_KEY || isTyping(event)) return;
    event.preventDefault();
    show();
  });
