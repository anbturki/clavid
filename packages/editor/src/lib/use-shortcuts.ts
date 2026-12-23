import { useEffect, useRef } from "react";
import type { Player } from "@/components/player/player";

const PLAY_KEY = " ";
const UNDO_KEY = "z";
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
