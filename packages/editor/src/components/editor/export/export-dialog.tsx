import {
  Button,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Switch,
} from "@anbase/components";
import { cn } from "@anbase/ui";
import {
  EXPORT_FORMAT,
  EXPORT_FORMATS,
  EXPORT_QUALITIES,
  type ExportFormat,
  type ExportQuality,
  type ExportSettings,
  GIF_FPS,
} from "clavid-engine/constants";
import { CLIP_KIND, isActive, type Timeline } from "clavid-engine/timeline";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { clipLabel } from "@/components/editor/timeline/clip-pill";
import { api, type RenderState } from "@/lib/api";
import {
  applyPreset,
  EXPORT_EXTENSION,
  EXPORT_PRESET,
  EXPORT_PRESETS,
  EXPORT_RANGE,
  type ExportRange,
  exportFileName,
  matchingPreset,
  outputSize,
  PRESET_LOOK,
  rangeFrames,
  resolutionChoices,
} from "@/lib/export-settings";
import { projectTitle } from "@/lib/glossary";
import { dimensions } from "@/lib/resolutions";
import { userMessage } from "@/lib/user-message";
import { ExportProgress } from "./export-progress";
import { Segmented } from "./segmented";

const FORMAT_LOOK = {
  mp4: { label: "MP4", hint: "H.264 with AAC sound. Plays everywhere." },
  webm: { label: "WebM", hint: "VP9 with Opus sound. Smaller, for websites." },
  gif: { label: "GIF", hint: `Loops without sound at ${GIF_FPS} fps.` },
} as const satisfies Record<ExportFormat, { label: string; hint: string }>;

const QUALITY_LABEL = {
  draft: "Draft",
  standard: "Standard",
  high: "High",
  best: "Best",
} as const satisfies Record<ExportQuality, string>;

const RANGE_LABEL = {
  all: "Whole video",
  composition: "Composition",
  custom: "Custom",
} as const satisfies Record<ExportRange, string>;

const SECONDS_DECIMALS = 1;
const seconds = (frames: number, fps: number) => `${(frames / fps).toFixed(SECONDS_DECIMALS)} s`;

const Row: React.FC<{ label: string; htmlFor?: string; children: React.ReactNode }> = ({
  label,
  htmlFor,
  children,
}) => (
  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-3">
    <label htmlFor={htmlFor} className="pt-1.5 text-xs font-medium text-muted-foreground">
      {label}
    </label>
    <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
  </div>
);

const Hint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-[11px] leading-snug text-muted-foreground">{children}</p>
);

const compositionAt = (timeline: Timeline, frame: number) =>
  timeline.tracks
    .filter((track) => !track.hidden)
    .flatMap((track) => track.clips)
    .find((clip) => clip.kind === CLIP_KIND.composition && isActive(clip, frame));

const secondsInput = (value: string) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export type ExportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  timeline: Timeline;
  frame: number;
};

/** Export settings grouped as editors group them (preset, file, picture, range, sound), then the export's progress. */
export const ExportDialog: React.FC<ExportDialogProps> = ({
  open,
  onOpenChange,
  name,
  timeline,
  frame,
}) => {
  const video = { width: timeline.width, height: timeline.height };
  const [settings, setSettings] = useState<ExportSettings>(() =>
    applyPreset(EXPORT_PRESET.youtube, video),
  );
  const [fileName, setFileName] = useState(() => projectTitle(name));
  const [rangeKind, setRangeKind] = useState<ExportRange>(EXPORT_RANGE.all);
  const [custom, setCustom] = useState({
    fromSeconds: 0,
    toSeconds: timeline.durationInFrames / timeline.fps,
  });
  const [job, setJob] = useState<RenderState>();
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    if (!open) setJob(undefined);
  }, [open]);

  const composition = compositionAt(timeline, frame);
  const rangeChoice = (() => {
    if (rangeKind === EXPORT_RANGE.composition && composition)
      return {
        kind: EXPORT_RANGE.composition,
        from: composition.start,
        to: composition.start + composition.duration,
      };
    if (rangeKind === EXPORT_RANGE.custom) return { kind: EXPORT_RANGE.custom, ...custom };
    return { kind: EXPORT_RANGE.all };
  })();
  const range = rangeFrames(rangeChoice, timeline);
  const frames = range ? range.to - range.from : timeline.durationInFrames;
  const size = outputSize(video, settings.scale);
  const gif = settings.format === EXPORT_FORMAT.gif;
  const preset = matchingPreset(settings, video);
  const sizes = resolutionChoices(video);
  const update = (change: Partial<ExportSettings>) => setSettings((was) => ({ ...was, ...change }));

  const start = async () => {
    if (range === null) return;
    setStarting(true);
    setProblem(undefined);
    try {
      setJob(await api.startExport(name, { ...settings, range }));
    } catch (error) {
      setProblem(`Couldn't start the export. ${userMessage(error)}`);
    } finally {
      setStarting(false);
    }
  };

  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px] gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-1 border-b px-5 py-4 text-left">
          <DialogTitle className="text-base">Export</DialogTitle>
          <DialogDescription className="text-xs">
            {projectTitle(name)}, {dimensions(video)},{" "}
            {seconds(timeline.durationInFrames, timeline.fps)}
          </DialogDescription>
        </DialogHeader>

        {job && (
          <ExportProgress
            job={job}
            fileName={exportFileName(fileName, settings.format)}
            onAgain={() => setJob(undefined)}
          />
        )}

        {!job && (
          <>
            <div className="flex flex-col gap-4 px-5 py-4">
              <div role="radiogroup" aria-label="Preset" className="grid grid-cols-5 gap-1.5">
                {EXPORT_PRESETS.map((each) => {
                  const look = PRESET_LOOK[each];
                  const on = each === preset;
                  return (
                    // biome-ignore lint/a11y/useSemanticElements: a card-like choice; radio inputs cannot hold the two-line layout.
                    <button
                      key={each}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setSettings(applyPreset(each, video))}
                      className={cn(
                        "flex flex-col items-start gap-0.5 rounded-md border px-2 py-1.5 text-left outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring",
                        on && "border-primary bg-primary/10",
                      )}
                    >
                      <span className="text-xs font-semibold">{look.label}</span>
                      <span className="text-[10.5px] leading-tight text-muted-foreground">
                        {look.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-3 border-t pt-4">
                <Row label="File name" htmlFor="export-file-name">
                  <div className="flex items-center gap-1.5">
                    <Input
                      id="export-file-name"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      className="h-8 text-sm"
                    />
                    <span className="shrink-0 text-xs text-muted-foreground">
                      .{EXPORT_EXTENSION[settings.format]}
                    </span>
                  </div>
                </Row>
                <Row label="Format">
                  <Segmented
                    label="Format"
                    value={settings.format}
                    onChange={(format) =>
                      update({ format, audio: format !== EXPORT_FORMAT.gif && settings.audio })
                    }
                    options={EXPORT_FORMATS.map((value) => ({
                      value,
                      label: FORMAT_LOOK[value].label,
                    }))}
                  />
                  <Hint>{FORMAT_LOOK[settings.format].hint}</Hint>
                </Row>
              </div>

              <div className="flex flex-col gap-3 border-t pt-4">
                <Row label="Size">
                  <Select
                    value={String(settings.scale)}
                    onValueChange={(value) => {
                      const picked = sizes.find((choice) => String(choice.scale) === value);
                      if (picked) update({ scale: picked.scale });
                    }}
                  >
                    <SelectTrigger size="sm" aria-label="Size" className="h-8 w-full">
                      <span className="flex items-baseline gap-2">
                        <span className="font-medium">
                          {sizes.find((choice) => choice.scale === settings.scale)?.name ??
                            `${size.height}p`}
                        </span>
                        <span className="ml-2 text-muted-foreground tabular-nums">
                          {dimensions(size)}
                        </span>
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      {sizes.map((choice) => (
                        <SelectItem key={choice.name} value={String(choice.scale)}>
                          <span className="flex w-full items-center gap-3">
                            <span className="w-16 font-medium">{choice.name}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {dimensions(choice)}
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Row>
                <Row label="Quality">
                  <Segmented
                    label="Quality"
                    value={settings.quality}
                    onChange={(quality) => update({ quality })}
                    options={EXPORT_QUALITIES.map((value) => ({
                      value,
                      label: QUALITY_LABEL[value],
                    }))}
                  />
                  <Hint>Higher quality keeps more detail and makes a larger file.</Hint>
                </Row>
                <Row label="Frame rate">
                  <p className="pt-1.5 text-sm tabular-nums">
                    {gif ? GIF_FPS : timeline.fps} fps
                    <span className="ml-2 text-xs text-muted-foreground">
                      {gif ? "for GIF" : "as the video was made"}
                    </span>
                  </p>
                </Row>
              </div>

              <div className="flex flex-col gap-3 border-t pt-4">
                <Row label="Range">
                  <Segmented
                    label="Range"
                    value={rangeKind}
                    onChange={setRangeKind}
                    options={[
                      { value: EXPORT_RANGE.all, label: RANGE_LABEL.all },
                      {
                        value: EXPORT_RANGE.composition,
                        label: RANGE_LABEL.composition,
                        disabled: !composition,
                      },
                      { value: EXPORT_RANGE.custom, label: RANGE_LABEL.custom },
                    ]}
                  />
                  {rangeKind === EXPORT_RANGE.composition && composition && (
                    <Hint>
                      {clipLabel(composition, timeline)}, the composition under the playhead.
                    </Hint>
                  )}
                  {rangeKind === EXPORT_RANGE.custom && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      From
                      <Input
                        type="number"
                        min={0}
                        step={0.1}
                        aria-label="Start, in seconds"
                        value={custom.fromSeconds}
                        onChange={(e) =>
                          setCustom((was) => ({
                            ...was,
                            fromSeconds: secondsInput(e.target.value),
                          }))
                        }
                        className="h-8 w-20 text-sm tabular-nums"
                      />
                      to
                      <Input
                        type="number"
                        min={0}
                        step={0.1}
                        aria-label="End, in seconds"
                        value={custom.toSeconds}
                        onChange={(e) =>
                          setCustom((was) => ({ ...was, toSeconds: secondsInput(e.target.value) }))
                        }
                        className="h-8 w-20 text-sm tabular-nums"
                      />
                      seconds
                    </div>
                  )}
                  {range === null && (
                    <Hint>
                      <span className="text-destructive">The end must come after the start.</span>
                    </Hint>
                  )}
                </Row>
                <Row label="Sound" htmlFor="export-sound">
                  <div className="flex items-center gap-2 pt-1">
                    <Switch
                      id="export-sound"
                      size="sm"
                      checked={settings.audio && !gif}
                      disabled={gif}
                      onCheckedChange={(audio) => update({ audio })}
                    />
                    <span className="text-sm">{gif ? "GIFs have no sound" : "Include sound"}</span>
                  </div>
                </Row>
              </div>
              {problem && (
                <p role="alert" className="text-sm text-destructive">
                  {problem}
                </p>
              )}
            </div>

            <DialogFooter className="flex-row items-center gap-2 border-t bg-(--panel-head) px-5 py-3 sm:justify-between">
              <p className="min-w-0 truncate text-xs text-muted-foreground tabular-nums">
                {FORMAT_LOOK[settings.format].label}, {dimensions(size)},{" "}
                {seconds(frames, timeline.fps)}
              </p>
              <div className="flex shrink-0 gap-2">
                <DialogClose asChild>
                  <Button variant="ghost" size="sm">
                    Cancel
                  </Button>
                </DialogClose>
                <Button size="sm" onClick={start} disabled={starting || range === null}>
                  <Download />
                  {starting ? "Starting…" : "Export"}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </DialogRoot>
  );
};
