import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@anbase/components";
import type { Clip, OpCall, Timeline } from "clavid-engine/timeline";
import { Plus } from "lucide-react";
import { startMoving, stillSettings } from "@/lib/new-movement";

/** Picks a setting that stays the same now and gives it a first keyframe at the playhead. */
export const StartMoving: React.FC<{
  timeline: Timeline;
  clip: Clip;
  elementId: string | undefined;
  /** The playhead, in frames from the start of the clip or layer. */
  at: () => number;
  onSave: (label: string, op: OpCall) => Promise<void>;
}> = ({ timeline, clip, elementId, at, onSave }) => {
  const settings = stillSettings(clip, elementId, timeline);
  if (settings.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="xs" variant="secondary">
          <Plus />
          Make a setting move
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {settings.map((setting) => (
          <DropdownMenuItem
            key={setting.name}
            onSelect={() => void onSave(setting.label, startMoving(clip, elementId, setting, at()))}
          >
            {setting.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
