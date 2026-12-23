import { Button, Slider } from "@anbase/components";
import type { Timeline } from "clavid-engine/timeline";
import { Pause, Play } from "lucide-react";
import { useFrame } from "./frame-store";
import type { Player } from "./player";
import { PlayerSurfaceView } from "./player-surface";
import { VolumeControl } from "./volume-control";

const timecode = (frame: number, fps: number) => {
  const seconds = frame / fps;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;
};

/** The engine preview page plus transport controls; fills its parent. */
export const PreviewPlayer: React.FC<{ player: Player; timeline: Timeline }> = ({
  player,
  timeline,
}) => {
  const { view } = player;
  const frame = useFrame(player.frames);
  const last = timeline.durationInFrames - 1;
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-black">
        <PlayerSurfaceView
          surface={player.surface}
          className="absolute inset-0 h-full w-full border-0"
        />
        {view.error && (
          <div className="absolute inset-x-0 bottom-0 bg-destructive/90 p-2 text-sm text-white">
            {view.error}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button
          size="icon"
          variant="secondary"
          disabled={!view.ready}
          onClick={view.playing ? player.pause : player.play}
          aria-label={view.playing ? "Pause" : "Play"}
        >
          {view.playing ? <Pause /> : <Play />}
        </Button>
        <Slider
          className="flex-1"
          min={0}
          max={last}
          step={1}
          value={[Math.min(frame, last)]}
          onValueChange={([frame]) => player.seek(frame ?? 0)}
          disabled={!view.ready}
          thumbLabels="Playback position"
        />
        <span className="w-40 text-right font-mono text-xs text-muted-foreground">
          {timecode(frame, timeline.fps)} / {timecode(timeline.durationInFrames, timeline.fps)}
        </span>
        <VolumeControl player={player} />
      </div>
    </div>
  );
};
