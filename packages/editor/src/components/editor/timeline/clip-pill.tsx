import { cn } from "@anbase/ui";
import { CLIP_KIND, type Clip, type ClipKind, type Timeline } from "clavid-engine/timeline";
import { Captions, Film, Image, Layers, type LucideIcon, Music, Square, Type } from "lucide-react";
import { KeyMark } from "@/components/editor/keyframes/key-mark";
import { api } from "@/lib/api";
import { fileName } from "@/lib/file-name";
import { clipKindLabel } from "@/lib/glossary";
import type { KeyMarker } from "@/lib/keyframes";

/** Each kind's icon and colour token (editor-surface in index.css). */
const KIND_LOOK: Record<ClipKind, { icon: LucideIcon; tone: string }> = {
  composition: { icon: Layers, tone: "var(--clip-scene)" },
  image: { icon: Image, tone: "var(--clip-image)" },
  video: { icon: Film, tone: "var(--clip-video)" },
  audio: { icon: Music, tone: "var(--clip-sound)" },
  text: { icon: Type, tone: "var(--clip-text)" },
  subtitle: { icon: Captions, tone: "var(--clip-caption)" },
  solid: { icon: Square, tone: "var(--clip-solid)" },
};

export const clipTone = (kind: ClipKind) => KIND_LOOK[kind].tone;

/** The icon each kind of clip carries on the timeline and in the scene list. */
export const clipIcon = (kind: ClipKind): LucideIcon => KIND_LOOK[kind].icon;

const WAVEFORM =
  "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.32) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgb(255 255 255 / 0.18) 0 1px, transparent 1px 7px)";

const seconds = (frames: number, fps: number) => `${(frames / fps).toFixed(1)}s`;

const assetName = (timeline: Timeline, assetId: string) =>
  fileName(timeline.assets[assetId]?.src ?? assetId);

/** What a clip is called on screen: its own label, else what it shows, never an internal id. */
export const clipLabel = (clip: Clip, timeline: Timeline): string => {
  if (clip.label) return clip.label;
  switch (clip.kind) {
    case CLIP_KIND.text:
      return clip.text;
    case CLIP_KIND.solid:
    case CLIP_KIND.composition:
      return clipKindLabel(clip.kind);
    case CLIP_KIND.image:
    case CLIP_KIND.video:
    case CLIP_KIND.audio:
      return assetName(timeline, clip.asset);
    case CLIP_KIND.subtitle:
      return clip.asset ? assetName(timeline, clip.asset) : clipKindLabel(clip.kind);
  }
};

/** Repeated thumbnail for image clips, a colour fill for solids. */
const clipBackground = (clip: Clip, timeline: Timeline): React.CSSProperties | undefined => {
  switch (clip.kind) {
    case CLIP_KIND.image: {
      const src = timeline.assets[clip.asset]?.src;
      return src ? { backgroundImage: `url("${api.mediaUrl(src)}")` } : undefined;
    }
    case CLIP_KIND.solid:
      return { backgroundColor: clip.color };
    case CLIP_KIND.audio:
      return {
        backgroundImage: WAVEFORM,
        backgroundSize: "100% 45%",
        backgroundPosition: "bottom",
        backgroundRepeat: "no-repeat",
      };
    case CLIP_KIND.video:
    case CLIP_KIND.text:
    case CLIP_KIND.subtitle:
    case CLIP_KIND.composition:
      return undefined;
  }
};

/** A clip's colour travels as a custom property, so every utility can read it. */
export type ClipStyle = React.CSSProperties & { "--clip": string };

const FILMSTRIP_KINDS: readonly ClipKind[] = [CLIP_KIND.image];

export type ClipPillProps = {
  clip: Clip;
  timeline: Timeline;
  selected: boolean;
  /** Leaves room on the left for the button that opens a composition's elements. */
  roomForToggle?: boolean;
  /** Too narrow for a name: the icon alone, the name stays in the tooltip. */
  compact?: boolean;
  /** Wide enough to show the length at the right end. */
  showDuration?: boolean;
  /** Its track is silenced while watching (mute or solo elsewhere). */
  quiet?: boolean;
  /** The clip's own keyframes; `at` is pixels from the clip's left edge. */
  keys?: readonly (KeyMarker & { at: number })[];
};

/** One clip on its track: the kind's colour, icon and name on a single line, the length at the end when it fits. */
export const ClipPill: React.FC<ClipPillProps> = ({
  clip,
  timeline,
  selected,
  roomForToggle,
  compact,
  showDuration,
  quiet,
  keys,
}) => {
  const look = KIND_LOOK[clip.kind];
  const Icon = look.icon;
  const filmstrip = FILMSTRIP_KINDS.includes(clip.kind);
  const tone: ClipStyle = { "--clip": look.tone };
  const label = clipLabel(clip, timeline);
  return (
    <div
      className={cn(
        "absolute inset-x-px inset-y-[3px] flex items-center gap-1.5 overflow-hidden rounded-[5px] bg-(--clip) bg-repeat-x px-1.5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] transition-[filter,opacity] hover:brightness-110",
        filmstrip && "bg-[length:auto_100%]",
        roomForToggle && "pl-6",
        quiet && "opacity-45 saturate-50",
        selected && "ring-2 ring-foreground ring-offset-1 ring-offset-card",
      )}
      style={{ ...tone, ...clipBackground(clip, timeline) }}
      title={label}
    >
      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5 rounded-[3px] text-[11px] leading-none font-semibold",
          filmstrip && "bg-black/55 px-1 py-0.5",
        )}
      >
        <Icon className="size-3 shrink-0 opacity-90" />
        {!compact && <span className="truncate">{label}</span>}
      </span>
      {showDuration && (
        <span className="ml-auto shrink-0 text-[10px] leading-none text-white/70 tabular-nums">
          {seconds(clip.duration, timeline.fps)}
        </span>
      )}
      {keys?.map((key) => (
        <KeyMark
          key={key.frame}
          segment={key.segment}
          filled
          className="pointer-events-none absolute bottom-[3px] size-[5px] -translate-x-1/2 text-white/85"
          style={{ left: key.at }}
        />
      ))}
    </div>
  );
};
