import { Button, Slider } from "@anbase/components";
import { cn } from "@anbase/ui";
import { Volume2, VolumeX } from "lucide-react";
import type { Player } from "./player";

const VOLUME_STEP = 0.01;

/** Mute and volume for what this player plays; only the listener's speakers change, never the video. */
export const VolumeControl: React.FC<{ player: Player; className?: string }> = ({
  player,
  className,
}) => {
  const { masterVolume: volume, masterMuted: muted } = player.mix;
  const apply = (masterVolume: number, masterMuted: boolean) =>
    player.updateMix({ masterVolume, masterMuted });
  const silent = muted || volume === 0;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={!player.view.ready}
        onClick={() => apply(volume, !muted)}
        aria-label={silent ? "Unmute" : "Mute"}
      >
        {silent ? <VolumeX /> : <Volume2 />}
      </Button>
      <Slider
        className="w-24"
        min={0}
        max={1}
        step={VOLUME_STEP}
        value={[muted ? 0 : volume]}
        onValueChange={([next]) => apply(next ?? volume, false)}
        disabled={!player.view.ready}
        thumbLabels="Volume"
      />
    </div>
  );
};
