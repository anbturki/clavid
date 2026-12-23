import { Select, SelectContent, SelectItem, SelectTrigger, Tooltip } from "@anbase/components";
import { cn } from "@anbase/ui";
import { NORMAL_SPEED, PLAYBACK_SPEEDS } from "clavid-engine/player";
import type { Player } from "@/components/player/player";

const label = (speed: number) => `${speed}×`;

const speedFrom = (value: string) => PLAYBACK_SPEEDS.find((speed) => String(speed) === value);

/** How fast the preview plays; only for watching, the video itself keeps its speed. */
export const SpeedControl: React.FC<{ player: Player; disabled: boolean }> = ({
  player,
  disabled,
}) => {
  const changed = player.speed !== NORMAL_SPEED;
  return (
    <Select
      value={String(player.speed)}
      disabled={disabled}
      onValueChange={(value) => {
        const next = speedFrom(value);
        if (next !== undefined) player.setSpeed(next);
      }}
    >
      <Tooltip content="Playback speed (preview only)">
        <SelectTrigger
          size="sm"
          variant="ghost"
          aria-label="Playback speed"
          className={cn(
            "w-auto shrink-0 justify-start px-2 tabular-nums text-foreground/75",
            changed && "bg-accent text-accent-foreground hover:bg-accent",
          )}
        >
          {label(player.speed)}
        </SelectTrigger>
      </Tooltip>
      <SelectContent align="end">
        {PLAYBACK_SPEEDS.map((speed) => (
          <SelectItem key={speed} value={String(speed)} className="tabular-nums">
            {speed === NORMAL_SPEED ? `${label(speed)} Normal` : label(speed)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
