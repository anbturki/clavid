import { ArrowLeftToLine, CopyPlus, ListPlus, SquareSplitHorizontal, Trash2 } from "lucide-react";
import { type FrameStore, useFrameSelector } from "@/components/player/frame-store";
import type { ClipActions } from "@/lib/use-clip-actions";
import { ToolButton } from "./tool-button";

/** What a person can do to the selected clip, next to the timeline's title. */
export const ClipTools: React.FC<{ actions: ClipActions; frames: FrameStore }> = ({
  actions,
  frames,
}) => {
  const canSplit = useFrameSelector(frames, actions.canSplit);
  return (
    <div className="flex items-center gap-1">
      <ToolButton
        icon={SquareSplitHorizontal}
        label="Split at the playhead (S)"
        disabled={!canSplit}
        onClick={actions.split}
      />
      <ToolButton
        icon={CopyPlus}
        label="Duplicate (Ctrl or Cmd+D)"
        disabled={!actions.wholeClip}
        onClick={() => void actions.duplicate()}
      />
      <ToolButton
        icon={Trash2}
        label="Delete (Delete)"
        disabled={!actions.canRemove}
        onClick={actions.remove}
      />
      <ToolButton
        icon={ArrowLeftToLine}
        label="Delete and close the gap (Shift+Delete)"
        disabled={!actions.wholeClip}
        onClick={actions.removeAndClose}
      />
      <ToolButton icon={ListPlus} label="Add a track on top" onClick={actions.addTrack} />
    </div>
  );
};
