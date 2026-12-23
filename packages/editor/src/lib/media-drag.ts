import { useEffect, useRef, useState } from "react";
import type { MediaFile } from "./api";

const FILES = "Files";
const MEDIA = "application/x-clavid-media";

/** Something dragged over the editor: files from the computer, or one already in media/. */
export type Dropped = { uploads: File[]; media: MediaFile[] };

/** Kept here and not in the drag itself, because another website can put anything in a drag. */
let dragged: MediaFile | undefined;

export const startMediaDrag = (data: DataTransfer, file: MediaFile) => {
  dragged = file;
  data.effectAllowed = "copy";
  data.setData(MEDIA, file.src);
  window.addEventListener(
    "dragend",
    () => {
      dragged = undefined;
    },
    { once: true },
  );
};

export const carriesMedia = (data: DataTransfer | null): data is DataTransfer =>
  data !== null && (data.types.includes(FILES) || data.types.includes(MEDIA));

export const droppedFrom = (data: DataTransfer): Dropped => ({
  uploads: [...data.files],
  media: dragged && data.types.includes(MEDIA) ? [dragged] : [],
});

/** Takes media dropped anywhere on the page; true while some is being dragged over it. */
export const useMediaDrop = (onDrop: (dropped: Dropped) => void, enabled: boolean) => {
  const [dragging, setDragging] = useState(false);
  const latest = useRef({ onDrop, enabled });
  latest.current = { onDrop, enabled };
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (!carriesMedia(event.dataTransfer)) return;
      event.preventDefault();
      setDragging(latest.current.enabled);
    };
    const leave = (event: DragEvent) => {
      if (event.relatedTarget === null) setDragging(false);
    };
    const end = () => setDragging(false);
    const drop = (event: DragEvent) => {
      if (!carriesMedia(event.dataTransfer) || event.defaultPrevented) return;
      event.preventDefault();
      if (latest.current.enabled) latest.current.onDrop(droppedFrom(event.dataTransfer));
    };
    window.addEventListener("dragenter", over);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragend", end);
    window.addEventListener("drop", end, true);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", over);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragend", end);
      window.removeEventListener("drop", end, true);
      window.removeEventListener("drop", drop);
    };
  }, []);
  return dragging;
};
