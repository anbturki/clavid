import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@anbase/components";
import type { OpCall, Track } from "clavid-engine/timeline";
import { EllipsisVertical, Eye, EyeOff, Lock, LockOpen, Trash2 } from "lucide-react";
import type { EditVideo } from "@/lib/use-videos";

/** Hide, lock or delete one track. */
export const TrackMenu: React.FC<{ track: Track; badge: string; onEdit: EditVideo }> = ({
  track,
  badge,
  onEdit,
}) => {
  const save = (did: string, op: OpCall) =>
    void onEdit({ label: `${did} track ${badge}`, ops: [op] });
  const set = (did: string, flags: { hidden?: boolean; locked?: boolean }) =>
    save(did, { op: "set_track", input: { trackId: track.id, ...flags } });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Track ${badge} options`}
          onPointerDown={(e) => e.stopPropagation()}
          className="flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
        >
          <EllipsisVertical className="size-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem
          onSelect={() => set(track.hidden ? "Showed" : "Hid", { hidden: !track.hidden })}
        >
          {track.hidden ? <Eye /> : <EyeOff />}
          {track.hidden ? "Show in the video" : "Hide from the video"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => set(track.locked ? "Unlocked" : "Locked", { locked: !track.locked })}
        >
          {track.locked ? <LockOpen /> : <Lock />}
          {track.locked ? "Unlock" : "Lock"}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={track.locked}
          onSelect={() => save("Deleted", { op: "remove_track", input: { trackId: track.id } })}
        >
          <Trash2 />
          Delete track
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
