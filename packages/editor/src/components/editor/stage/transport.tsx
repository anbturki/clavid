import { Button, Tooltip } from "@anbase/components";
import { cn } from "@anbase/ui";
import type { Timeline } from "clavid-engine/timeline";
import {
  type LucideIcon,
  Maximize,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
} from "lucide-react";
import type { Player } from "@/components/player/player";
import { PlayheadTime } from "@/components/player/playhead";
import { VolumeControl } from "@/components/player/volume-control";
import { timecode } from "@/lib/timecode";
import { SpeedControl } from "./speed-control";
import type { Playback } from "./use-playback";

/** Frame steps stay on the arrow keys; on a phone-width preview the buttons would push the time under the transport. */
const WIDE_ONLY = "hidden sm:inline-flex";

const Control: React.FC<{
  icon: LucideIcon;
  label: string;
  keys?: string;
  onClick: () => void;
  disabled: boolean;
  pressed?: boolean;
  className?: string;
}> = ({ icon: Icon, label, keys, onClick, disabled, pressed, className }) => (
  <Tooltip content={keys ? `${label} (${keys})` : label}>
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        "text-foreground/75 hover:text-foreground",
        pressed && "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      <Icon />
    </Button>
  </Tooltip>
);

/** Under the preview: the frame-accurate time, the transport in the middle, loop, volume and full screen on the right. */
export const Transport: React.FC<{
  player: Player;
  timeline: Timeline;
  playback: Playback;
  onFullscreen: () => void;
}> = ({ player, timeline, playback, onFullscreen }) => {
  const { view } = player;
  const off = !view.ready;
  return (
    <div className="grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 bg-(--panel-head) px-3">
      <div className="flex min-w-0 items-baseline gap-1.5 tabular-nums">
        <span className="text-sm font-semibold text-primary">
          <PlayheadTime frames={player.frames} fps={timeline.fps} />
        </span>
        <span className="hidden truncate text-xs text-muted-foreground lg:inline">
          / {timecode(timeline.durationInFrames, timeline.fps)}
        </span>
      </div>
      <div className="flex items-center gap-0.5">
        <Control
          icon={SkipBack}
          label="Go to start"
          keys="Home"
          onClick={playback.toStart}
          disabled={off}
        />
        <Control
          icon={StepBack}
          label="Back one frame"
          keys="Left"
          onClick={() => playback.step(-1)}
          disabled={off}
          className={WIDE_ONLY}
        />
        <Button
          size="icon"
          className="mx-1.5 size-10 rounded-full shadow-sm transition-transform duration-150 hover:scale-105 active:scale-95"
          disabled={off}
          onClick={playback.toggle}
          aria-label={view.playing ? "Pause" : "Play"}
        >
          {view.playing ? (
            <Pause className="fill-current" />
          ) : (
            <Play className="ml-0.5 fill-current" />
          )}
        </Button>
        <Control
          icon={StepForward}
          label="Forward one frame"
          keys="Right"
          onClick={() => playback.step(1)}
          disabled={off}
          className={WIDE_ONLY}
        />
        <Control
          icon={SkipForward}
          label="Go to end"
          keys="End"
          onClick={playback.toEnd}
          disabled={off}
        />
      </div>
      <div className="flex items-center justify-end gap-1">
        <Control
          icon={Repeat}
          label={playback.loop ? "Stop looping" : "Loop"}
          onClick={() => playback.setLoop(!playback.loop)}
          disabled={off}
          pressed={playback.loop}
        />
        <SpeedControl player={player} disabled={off} />
        <VolumeControl player={player} className="hidden xl:flex" />
        <Control icon={Maximize} label="Full screen" onClick={onFullscreen} disabled={off} />
      </div>
    </div>
  );
};
