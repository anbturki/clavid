import { timecode } from "@/lib/timecode";
import { type FrameStore, useFrame } from "./frame-store";

/** The playhead's time; the only thing that re-renders as it moves. */
export const PlayheadTime: React.FC<{ frames: FrameStore; fps: number }> = ({ frames, fps }) => (
  <>{timecode(useFrame(frames), fps)}</>
);

/** A mark that follows the playhead; `left` turns the frame into its position. */
export const PlayheadMark: React.FC<
  { frames: FrameStore; left: (frame: number) => number | string } & Omit<
    React.ComponentProps<"div">,
    "style" | "children"
  >
> = ({ frames, left, ...rest }) => (
  <div aria-hidden {...rest} style={{ left: left(useFrame(frames)) }} />
);
