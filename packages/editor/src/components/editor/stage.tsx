import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
} from "@anbase/components";
import { cn } from "@anbase/ui";
import type { Timeline } from "clavid-engine/timeline";
import {
  Camera,
  CircleAlert,
  Grid3x3,
  LoaderCircle,
  type LucideIcon,
  MonitorPlay,
  Scan,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PLAYER_SURFACE, type Player } from "@/components/player/player";
import { PlayerSurfaceView } from "@/components/player/player-surface";
import {
  FIT,
  percent,
  scaleOf,
  ZOOM_PRESETS,
  type Zoom,
  zoomIn,
  zoomOut,
} from "@/lib/preview-zoom";
import { aspectRatio, dimensions, orientationName, resolutionName } from "@/lib/resolutions";
import { PictureHandles } from "./stage/picture-handles";
import { Transport } from "./stage/transport";
import { useFit } from "./stage/use-fit";
import { usePan } from "./stage/use-pan";
import type { Playback } from "./stage/use-playback";
import { useSaveStill } from "./stage/use-save-still";
import { PanelHeader } from "./workspace/panel-header";

const GLYPH_PX = 12;

/** The video's shape: a small outline drawn in that shape, and the ratio. */
const AspectBadge: React.FC<{ video: { width: number; height: number } }> = ({ video }) => {
  const long = Math.max(video.width, video.height);
  const ratio = aspectRatio(video);
  return (
    <Tooltip content={`${orientationName(video)} video, ${ratio}`}>
      <span className="mr-1 flex h-5 shrink-0 items-center gap-1.5 rounded px-1.5 text-xs font-semibold whitespace-nowrap text-foreground/80 tabular-nums">
        <span className="flex size-3 items-center justify-center" aria-hidden>
          <span
            className="rounded-[2px] border-[1.5px] border-current opacity-70"
            style={{
              width: (video.width / long) * GLYPH_PX,
              height: (video.height / long) * GLYPH_PX,
            }}
          />
        </span>
        {ratio}
      </span>
    </Tooltip>
  );
};

const PADDING_PX = 8;
const WHEEL_STEP_MS = 120;

const zoomValue = (zoom: Zoom) => String(zoom);

const zoomFrom = (value: string): Zoom | undefined => {
  if (value === FIT) return FIT;
  return ZOOM_PRESETS.find((preset) => String(preset) === value);
};

/** Ctrl or Cmd with the wheel (or a trackpad pinch) steps the zoom, at most one step per moment. */
const useWheelZoom = (
  view: React.RefObject<HTMLElement | null>,
  step: (closer: boolean) => void,
) => {
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => {
    const element = view.current;
    if (!element) return;
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (e.timeStamp - last < WHEEL_STEP_MS) return;
      last = e.timeStamp;
      latest.current(e.deltaY < 0);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [view]);
};

/** Where titles and important action stay clear of the edges on any screen: 90% and 80% of the frame. */
const SafeAreaGuides: React.FC = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    <div className="absolute inset-[5%] rounded-[2px] border border-white/45 mix-blend-difference" />
    <div className="absolute inset-[10%] rounded-[2px] border border-dashed border-white/45 mix-blend-difference" />
    <div className="absolute top-1/2 left-1/2 h-4 w-px -translate-1/2 bg-white/50 mix-blend-difference" />
    <div className="absolute top-1/2 left-1/2 h-px w-4 -translate-1/2 bg-white/50 mix-blend-difference" />
  </div>
);

/** Thirds: where the eye lands first, the lines editors place subjects on. */
const ThirdsGrid: React.FC = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 mix-blend-difference">
    <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
    <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
    <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
    <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
  </div>
);

const Overlay: React.FC<{
  icon: LucideIcon;
  label: string;
  on: boolean;
  onToggle: () => void;
}> = ({ icon: Icon, label, on, onToggle }) => (
  <Tooltip content={on ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      aria-pressed={on}
      onClick={onToggle}
      className={cn(on && "bg-accent text-accent-foreground hover:bg-accent")}
    >
      <Icon />
    </Button>
  </Tooltip>
);

/** Renders the current frame the way the export does and downloads it. */
const SaveStillButton: React.FC<{ name: string; player: Player; timeline: Timeline }> = ({
  name,
  player,
  timeline,
}) => {
  const still = useSaveStill(name, timeline);
  return (
    <Tooltip content="Save this frame as a picture">
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Save this frame"
        disabled={!player.view.ready || still.saving}
        onClick={() => still.save(player.frames.get())}
      >
        {still.saving ? <LoaderCircle className="animate-spin" /> : <Camera />}
      </Button>
    </Tooltip>
  );
};

type PictureOptions = Omit<
  React.ComponentProps<typeof PictureHandles>,
  "page" | "playing" | "onPause" | "pan"
>;

/** The page the engine draws in; it is on this same address, so the editor can see where things are. */
const previewPage = ({ surface, view }: Player) => {
  if (surface.kind !== PLAYER_SURFACE.frame || !view.ready) return undefined;
  return surface.ref.current?.contentDocument ?? undefined;
};

/** The preview card: zoom and guides over the stage, the transport under it. */
export const Stage: React.FC<{
  name: string;
  player: Player;
  timeline: Timeline;
  playback: Playback;
  onFullscreen: () => void;
  /** Left out, the preview only shows the video and nothing on it can be picked. */
  picture?: PictureOptions;
}> = ({ name, player, timeline, playback, onFullscreen, picture }) => {
  const video = { width: timeline.width, height: timeline.height };
  const fit = useFit<HTMLDivElement>(video, PADDING_PX);
  const [zoom, setZoom] = useState<Zoom>(FIT);
  const [guides, setGuides] = useState(false);
  const [grid, setGrid] = useState(false);
  const scale = scaleOf(zoom, fit.scale);
  const size = {
    width: Math.round(video.width * scale),
    height: Math.round(video.height * scale),
  };
  const pannable = size.width > fit.size.width + 1 || size.height > fit.size.height + 1;
  const pan = usePan(fit.ref);

  useWheelZoom(fit.ref, (closer) =>
    setZoom((current) => (closer ? zoomIn(current, fit.scale) : zoomOut(current, fit.scale))),
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new zoom is exactly when the view re-centres.
  useLayoutEffect(() => {
    const view = fit.ref.current;
    if (!view) return;
    view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
    view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
  }, [zoom]);

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <PanelHeader title="Preview" icon={MonitorPlay}>
        <div className="flex min-w-0 items-center gap-1">
          <AspectBadge video={video} />
          <span className="mr-2 hidden shrink-0 items-baseline gap-2 text-xs whitespace-nowrap text-muted-foreground tabular-nums xl:flex">
            <span className="font-semibold text-foreground/80">{resolutionName(video)}</span>
            <span>{dimensions(video)}</span>
            <span className="hidden 2xl:inline">{timeline.fps} fps</span>
          </span>
          <SaveStillButton name={name} player={player} timeline={timeline} />
          <Overlay icon={Grid3x3} label="Grid" on={grid} onToggle={() => setGrid(!grid)} />
          <Overlay icon={Scan} label="Safe areas" on={guides} onToggle={() => setGuides(!guides)} />
          <Select
            value={zoomValue(zoom)}
            onValueChange={(value) => {
              const next = zoomFrom(value);
              if (next !== undefined) setZoom(next);
            }}
          >
            <Tooltip content="Preview size (Ctrl or Cmd + scroll to zoom)">
              <SelectTrigger
                size="xs"
                variant="ghost"
                aria-label="Preview size"
                className="w-auto shrink-0 justify-start gap-1.5 tabular-nums"
              >
                <SelectValue />
              </SelectTrigger>
            </Tooltip>
            <SelectContent align="end">
              <SelectItem value={FIT}>Fit ({percent(fit.scale)})</SelectItem>
              {ZOOM_PRESETS.map((preset) => (
                <SelectItem key={preset} value={zoomValue(preset)}>
                  {preset}%
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PanelHeader>
      <div
        ref={fit.ref}
        className="min-h-0 flex-1 overflow-auto bg-canvas bg-[radial-gradient(var(--dot)_1px,transparent_1.2px)] bg-[size:18px_18px] bg-local [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]"
      >
        <div
          className="grid min-h-full w-max min-w-full place-items-center"
          style={{ padding: PADDING_PX }}
        >
          <div
            className="relative overflow-hidden bg-black shadow-[0_12px_40px_-16px_oklch(0_0_0/0.55)]"
            style={size}
          >
            <PlayerSurfaceView
              surface={player.surface}
              className="block size-full border-0 bg-transparent"
            />
            {grid && <ThirdsGrid />}
            {guides && <SafeAreaGuides />}
            {picture && (
              <PictureHandles
                {...picture}
                page={previewPage(player)}
                playing={player.view.playing}
                onPause={player.pause}
                pan={pannable ? pan : undefined}
              />
            )}
            {pannable && !picture && (
              <div
                aria-hidden
                className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
                {...pan}
              />
            )}
          </div>
        </div>
      </div>
      <Transport
        player={player}
        timeline={timeline}
        playback={playback}
        onFullscreen={onFullscreen}
      />
      {player.view.error && (
        <div
          role="alert"
          className="absolute top-12 left-1/2 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-md bg-destructive px-3 py-2 text-sm text-white shadow-lg"
        >
          <CircleAlert className="size-4 shrink-0" />
          <span className="truncate">{player.view.error}</span>
        </div>
      )}
    </div>
  );
};
