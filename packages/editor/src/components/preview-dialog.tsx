import { DialogContent, DialogRoot, DialogTitle } from "@anbase/components";
import type { Timeline } from "clavid-engine/timeline";
import { useSpaceToPlay } from "@/lib/use-shortcuts";
import { PreviewPlayer } from "./player/preview-player";
import { usePlayer } from "./player/use-player";

const LargePreview: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const player = usePlayer(timeline, true);
  useSpaceToPlay(player);
  return <PreviewPlayer player={player} timeline={timeline} />;
};

/** The video large and on its own, over the editor. */
export const PreviewDialog: React.FC<{
  timeline: Timeline;
  open: boolean;
  onClose: () => void;
}> = ({ timeline, open, onClose }) => (
  <DialogRoot open={open} onOpenChange={(next) => !next && onClose()}>
    <DialogContent
      className="flex aspect-video flex-col pt-12 sm:max-w-6xl"
      aria-describedby={undefined}
    >
      <DialogTitle className="sr-only">Preview</DialogTitle>
      {open && <LargePreview timeline={timeline} />}
    </DialogContent>
  </DialogRoot>
);
