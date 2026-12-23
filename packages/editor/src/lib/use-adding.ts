import { toast } from "@anbase/components/toast";
import { parseSubtitles, type Timeline } from "clavid-engine/timeline";
import { useRef, useState } from "react";
import type { FrameStore } from "@/components/player/frame-store";
import { api, type MediaFile, type SavedScene } from "./api";
import type { TimelineSelection } from "./element-rows";
import { fileName } from "./file-name";
import {
  type Added,
  addFiles,
  addPiece,
  type FileToAdd,
  PIECE_LABELS,
  type Piece,
  type Place,
} from "./new-clips";
import { type Filled, sceneOps } from "./scene-slots";
import { useReloadMedia } from "./use-media";
import { type EditVideo, MAX_LABEL } from "./use-videos";
import { userMessage } from "./user-message";

const NO_CAPTIONS = "No captions found in that file.";

/** Caption files become captions in the video itself, so each line can be changed by hand. */
const ready = async (file: MediaFile): Promise<FileToAdd | undefined> => {
  if (file.kind !== "captions") return { file };
  const text = await (await fetch(api.mediaUrl(file.src))).text();
  const cues = parseSubtitles(text);
  if (cues.length > 0) return { file, cues };
  toast.error(NO_CAPTIONS);
  return undefined;
};

export type AddingOptions = {
  timeline: Timeline;
  frames: FrameStore;
  onEdit: EditVideo;
  onSelect: (selection: TimelineSelection | undefined) => void;
};

/** Adds pieces and files to the video, at the playhead unless a place is given. */
export const useAdding = ({ timeline, frames, onEdit, onSelect }: AddingOptions) => {
  const [uploading, setUploading] = useState<string>();
  const reloadMedia = useReloadMedia();
  const latest = useRef(timeline);
  latest.current = timeline;
  const here = (): Place => ({ frame: frames.get() });

  const save = async (
    what: string,
    added: { ops: Added["ops"]; selection?: TimelineSelection },
  ) => {
    if (added.ops.length === 0) return;
    await onEdit({ label: `Added ${what}`.slice(0, MAX_LABEL), ops: added.ops });
    onSelect(added.selection);
  };

  const piece = (kind: Piece) =>
    save(PIECE_LABELS[kind].toLowerCase(), addPiece(latest.current, kind, here()));

  const files = async (chosen: readonly MediaFile[], place = here()) => {
    const usable: FileToAdd[] = [];
    for (const file of chosen) {
      const found = await ready(file).catch(() => {
        toast.error(NO_CAPTIONS);
        return undefined;
      });
      if (found) usable.push(found);
    }
    const [first] = usable;
    if (!first) return;
    const what = usable.length === 1 ? fileName(first.file.src) : `${usable.length} files`;
    await save(what, addFiles(latest.current, usable, place));
  };

  /** Copies files from the computer into media/, then adds them. */
  const upload = async (chosen: readonly File[], place = here()) => {
    const saved: MediaFile[] = [];
    for (const file of chosen) {
      setUploading(file.name);
      try {
        saved.push(await api.upload(file));
      } catch (error) {
        toast.error(`${file.name}: ${userMessage(error)}`);
      }
    }
    setUploading(undefined);
    await reloadMedia();
    await files(saved, place);
  };

  const scene = (saved: SavedScene, filled: Filled) =>
    save(saved.name, sceneOps(latest.current, saved, filled, here()));

  return { piece, files, upload, scene, uploading };
};
export type Adding = ReturnType<typeof useAdding>;
