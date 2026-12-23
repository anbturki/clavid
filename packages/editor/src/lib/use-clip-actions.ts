import {
  CLIP_KIND,
  type Clip,
  clipEnd,
  type OpCall,
  type Timeline,
  type Track,
} from "clavid-engine/timeline";
import { useRef } from "react";
import { clipLabel } from "@/components/editor/timeline/clip-pill";
import type { FrameStore } from "@/components/player/frame-store";
import { duplicateOf, trackHolding } from "./clip-moves";
import { elementRows, type TimelineSelection } from "./element-rows";
import { pastedClip } from "./new-clips";
import { type EditVideo, MAX_LABEL } from "./use-videos";

const crosses = (clip: Clip, frame: number) => clip.start < frame && frame < clipEnd(clip);

export type ClipActionsOptions = {
  timeline: Timeline;
  selected: TimelineSelection | undefined;
  frames: FrameStore;
  onEdit: EditVideo;
  onSelect: (selection: TimelineSelection | undefined) => void;
};

const layerName = (clip: Clip, elementId: string) => {
  if (clip.kind !== CLIP_KIND.composition) return undefined;
  return elementRows(clip).find((row) => row.element.id === elementId)?.element.name;
};

/** Split, copy and delete for what is selected; with nothing selected, a split cuts every clip under the playhead. */
export const useClipActions = (options: ClipActionsOptions) => {
  const { timeline, selected, frames, onEdit, onSelect } = options;
  const copied = useRef<{ clip: Clip; trackId: string }>(undefined);
  const holder = selected && trackHolding(timeline, selected.clip);
  const track: Track | undefined = holder?.locked ? undefined : holder;
  const clip = track?.clips.find((each) => each.id === selected?.clip);
  const picked = holder?.clips.find((each) => each.id === selected?.clip);
  const layer = selected?.element;
  const wholeClip = clip !== undefined && layer === undefined;

  const save = (label: string, op: OpCall) =>
    onEdit({ label: label.slice(0, MAX_LABEL), ops: [op] });

  const canSplit = (frame: number) => {
    if (selected) return clip !== undefined && crosses(clip, frame);
    return timeline.tracks.some(
      (each) => !each.locked && each.clips.some((one) => crosses(one, frame)),
    );
  };
  const split = () => {
    const frame = frames.get();
    if (!canSplit(frame)) return;
    if (!clip) {
      void save("Split at the playhead", { op: "split_at", input: { frame } });
      return;
    }
    const input = { clipId: clip.id, frame };
    void save(`Split ${clipLabel(clip, timeline)}`, { op: "split_clip", input });
  };
  const duplicate = async () => {
    if (!track || !clip || !wholeClip) return;
    const copy = duplicateOf(timeline, track, clip);
    await save(`Copied ${clipLabel(clip, timeline)}`, copy.op);
    onSelect({ clip: copy.id });
  };
  const copy = () => {
    if (!holder || !picked || layer !== undefined) return false;
    copied.current = { clip: picked, trackId: holder.id };
    return true;
  };
  const paste = async () => {
    if (!copied.current) return;
    const place = { frame: frames.get(), trackId: copied.current.trackId };
    const { ops, selection } = pastedClip(timeline, copied.current.clip, place);
    await onEdit({
      label: `Pasted ${clipLabel(copied.current.clip, timeline)}`.slice(0, MAX_LABEL),
      ops,
    });
    onSelect(selection);
  };
  const remove = () => {
    if (!clip) return;
    onSelect(undefined);
    if (layer === undefined) {
      const input = { clipId: clip.id };
      void save(`Deleted ${clipLabel(clip, timeline)}`, { op: "remove_clip", input });
      return;
    }
    const input = { clipId: clip.id, elementId: layer };
    void save(`Deleted ${layerName(clip, layer) ?? "a layer"}`, { op: "remove_element", input });
  };
  const removeAndClose = () => {
    if (!clip || !wholeClip) return;
    onSelect(undefined);
    const input = { clipIds: [clip.id] };
    void save(`Deleted ${clipLabel(clip, timeline)} and closed the gap`, {
      op: "ripple_delete",
      input,
    });
  };

  return {
    canSplit,
    canRemove: clip !== undefined,
    wholeClip,
    split,
    duplicate,
    copy,
    paste,
    deselect: () => onSelect(undefined),
    remove,
    removeAndClose,
    addTrack: () => void save("Added a track", { op: "add_track", input: {} }),
  };
};
export type ClipActions = ReturnType<typeof useClipActions>;
