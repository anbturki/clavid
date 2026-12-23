import { Tooltip } from "@anbase/components";
import { cn } from "@anbase/ui";
import type { Track } from "clavid-engine/timeline";
import { EyeOff, Lock, type LucideIcon } from "lucide-react";

const Mark: React.FC<{ icon: LucideIcon; label: string }> = ({ icon: Icon, label }) => (
  <span
    title={label}
    aria-label={label}
    role="img"
    className="flex size-[18px] shrink-0 items-center justify-center text-muted-foreground"
  >
    <Icon className="size-3" />
  </span>
);

/** M and S, as on a mixing desk: what you hear while watching, never the video itself. */
const MonitorButton: React.FC<{
  letter: string;
  label: string;
  on: boolean;
  tone: string;
  onToggle: () => void;
}> = ({ letter, label, on, tone, onToggle }) => (
  <Tooltip content={label}>
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onToggle}
      className={cn(
        "flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border text-[10px] font-bold text-muted-foreground transition-colors hover:text-foreground",
        on && cn("border-transparent text-white hover:text-white", tone),
      )}
    >
      {letter}
    </button>
  </Tooltip>
);

export type TrackMonitor = {
  muted: boolean;
  soloed: boolean;
  onMute: () => void;
  onSolo: () => void;
};

/** A track's badge (V1, A1) and what it holds, marked when it is locked or hidden; sound tracks get mute and solo. */
export const TrackHeader: React.FC<{
  track: Track;
  badge: string;
  name: string;
  sound: boolean;
  alt: boolean;
  monitor?: TrackMonitor;
  menu?: React.ReactNode;
}> = ({ track, badge, name, sound, alt, monitor, menu }) => (
  <div
    className={cn(
      "flex h-full items-center gap-1.5 border-r bg-card pr-1.5 pl-2",
      alt && "bg-[linear-gradient(var(--row-alt),var(--row-alt))]",
    )}
  >
    <span
      className={cn(
        "flex h-[18px] min-w-7 shrink-0 items-center justify-center rounded-[4px] px-1 text-[10px] font-bold tabular-nums",
        sound
          ? "bg-(--clip-sound)/18 text-(--clip-sound)"
          : "bg-(--clip-video)/18 text-(--clip-video)",
      )}
    >
      {badge}
    </span>
    <span className="mr-auto truncate text-xs font-medium text-foreground/80" title={name}>
      {name}
    </span>
    {track.locked && <Mark icon={Lock} label="Locked" />}
    {track.hidden && <Mark icon={EyeOff} label="Hidden from the video" />}
    {monitor && (
      <>
        <MonitorButton
          letter="M"
          label={monitor.muted ? "Unmute this track" : "Mute this track while watching"}
          on={monitor.muted}
          tone="bg-(--clip-caption)"
          onToggle={monitor.onMute}
        />
        <MonitorButton
          letter="S"
          label={monitor.soloed ? "Stop soloing" : "Hear only this track while watching"}
          on={monitor.soloed}
          tone="bg-primary text-primary-foreground hover:text-primary-foreground"
          onToggle={monitor.onSolo}
        />
      </>
    )}
    {menu}
  </div>
);
