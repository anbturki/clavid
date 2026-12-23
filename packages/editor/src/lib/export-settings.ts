import {
  EXPORT_FORMAT,
  EXPORT_QUALITY,
  EXPORT_SCALE_LIMITS,
  type ExportFormat,
  type ExportQuality,
  type ExportSettings,
} from "clavid-engine/constants";
import { safeFileName } from "./file-name";
import { even, resolutionName, STANDARD_SIZES, shortSide } from "./resolutions";

type Size = { width: number; height: number };

export type ResolutionChoice = Size & { name: string; scale: number };

const SCALE_TOLERANCE = 1e-6;
const sameScale = (a: number, b: number) => Math.abs(a - b) < SCALE_TOLERANCE;
const withinLimits = (scale: number) =>
  scale >= EXPORT_SCALE_LIMITS.min - SCALE_TOLERANCE &&
  scale <= EXPORT_SCALE_LIMITS.max + SCALE_TOLERANCE;

export const outputSize = (video: Size, scale: number): Size => ({
  width: even(video.width * scale),
  height: even(video.height * scale),
});

/** The standard sizes in the video's shape that an export can be, plus the video's own size when it is not standard. */
export const resolutionChoices = (video: Size): ResolutionChoice[] => {
  const own = shortSide(video);
  const shorts: number[] = STANDARD_SIZES.map((size) => size.short);
  const all = shorts.includes(own) ? shorts : [...shorts, own].sort((a, b) => a - b);
  return all
    .map((short) => {
      const scale = short / own;
      const size = outputSize(video, scale);
      return { ...size, name: resolutionName(size), scale };
    })
    .filter((choice) => withinLimits(choice.scale));
};

export const EXPORT_RANGES = ["all", "composition", "custom"] as const;
export type ExportRange = (typeof EXPORT_RANGES)[number];
export const EXPORT_RANGE: { readonly [K in ExportRange]: K } = {
  all: "all",
  composition: "composition",
  custom: "custom",
};

export type RangeChoice =
  | { kind: typeof EXPORT_RANGE.all }
  | { kind: typeof EXPORT_RANGE.composition; from: number; to: number }
  | { kind: typeof EXPORT_RANGE.custom; fromSeconds: number; toSeconds: number };

type Length = { fps: number; durationInFrames: number };

/** Frames [from, to) to export: undefined for the whole video, null when the range is empty. */
export const rangeFrames = (choice: RangeChoice, timeline: Length) => {
  const clamp = (frame: number) => Math.min(timeline.durationInFrames, Math.max(0, frame));
  switch (choice.kind) {
    case EXPORT_RANGE.all:
      return undefined;
    case EXPORT_RANGE.composition:
      return { from: clamp(choice.from), to: clamp(choice.to) };
    case EXPORT_RANGE.custom: {
      const from = clamp(Math.round(choice.fromSeconds * timeline.fps));
      const to = clamp(Math.round(choice.toSeconds * timeline.fps));
      return to > from ? { from, to } : null;
    }
  }
};

export const EXPORT_PRESETS = ["youtube", "social", "web", "gif", "draft"] as const;
export type ExportPreset = (typeof EXPORT_PRESETS)[number];
export const EXPORT_PRESET: { readonly [K in ExportPreset]: K } = {
  youtube: "youtube",
  social: "social",
  web: "web",
  gif: "gif",
  draft: "draft",
};

type PresetLook = {
  label: string;
  hint: string;
  format: ExportFormat;
  quality: ExportQuality;
  /** Short side in pixels; none keeps the video's own size. */
  short?: number;
};

/** Starting points people pick by where the video goes. */
export const PRESET_LOOK: { readonly [K in ExportPreset]: PresetLook } = {
  youtube: {
    label: "YouTube",
    hint: "Full size, high quality",
    format: EXPORT_FORMAT.mp4,
    quality: EXPORT_QUALITY.high,
  },
  social: {
    label: "Social",
    hint: "Full HD, smaller file",
    format: EXPORT_FORMAT.mp4,
    quality: EXPORT_QUALITY.standard,
    short: 1080,
  },
  web: {
    label: "Web",
    hint: "WebM for websites",
    format: EXPORT_FORMAT.webm,
    quality: EXPORT_QUALITY.standard,
    short: 1080,
  },
  gif: {
    label: "GIF",
    hint: "Loops, no sound",
    format: EXPORT_FORMAT.gif,
    quality: EXPORT_QUALITY.standard,
    short: 480,
  },
  draft: {
    label: "Draft",
    hint: "Fast check, HD",
    format: EXPORT_FORMAT.mp4,
    quality: EXPORT_QUALITY.draft,
    short: 720,
  },
};

const presetScale = (look: PresetLook, video: Size) => {
  const scale = look.short === undefined ? 1 : look.short / shortSide(video);
  return Math.min(EXPORT_SCALE_LIMITS.max, Math.max(EXPORT_SCALE_LIMITS.min, scale));
};

export const applyPreset = (preset: ExportPreset, video: Size): ExportSettings => {
  const look = PRESET_LOOK[preset];
  return {
    format: look.format,
    quality: look.quality,
    scale: presetScale(look, video),
    audio: look.format !== EXPORT_FORMAT.gif,
  };
};

/** The preset these settings came from, while nothing that preset sets has been changed. */
export const matchingPreset = (settings: ExportSettings, video: Size) =>
  EXPORT_PRESETS.find((preset) => {
    const look = PRESET_LOOK[preset];
    return (
      look.format === settings.format &&
      look.quality === settings.quality &&
      sameScale(presetScale(look, video), settings.scale)
    );
  });

export const EXPORT_EXTENSION: { readonly [K in ExportFormat]: string } = {
  mp4: "mp4",
  webm: "webm",
  gif: "gif",
};

const UNNAMED = "video";

export const exportFileName = (name: string, format: ExportFormat) =>
  `${safeFileName(name) || UNNAMED}.${EXPORT_EXTENSION[format]}`;
