import {
  createWriteStream,
  existsSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  type MediaTools,
  SAMPLE_MEDIA,
  sampleNameOf,
  type Timeline,
  TimelineError,
} from "clavid-engine";
import type { Folder } from "./folder";

export const MEDIA_KINDS = ["image", "video", "audio", "captions"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];
const [IMAGE, VIDEO, AUDIO, CAPTIONS] = MEDIA_KINDS;

const KIND_BY_EXTENSION: Readonly<Record<string, MediaKind | undefined>> = {
  ".mp4": VIDEO,
  ".mov": VIDEO,
  ".webm": VIDEO,
  ".mkv": VIDEO,
  ".mp3": AUDIO,
  ".wav": AUDIO,
  ".m4a": AUDIO,
  ".aac": AUDIO,
  ".ogg": AUDIO,
  ".flac": AUDIO,
  ".png": IMAGE,
  ".jpg": IMAGE,
  ".jpeg": IMAGE,
  ".gif": IMAGE,
  ".webp": IMAGE,
  ".svg": IMAGE,
  ".srt": CAPTIONS,
  ".vtt": CAPTIONS,
};
/** Text files: they have no length or size to look up. */
const NOT_PROBED: readonly string[] = [".svg", ".srt", ".vtt"];
const PROBES_AT_ONCE = 4;

const extensionOf = (file: string) => path.extname(file).toLowerCase();
const kindOf = (file: string) => KIND_BY_EXTENSION[extensionOf(file)];

const REMOTE = /^https?:\/\//;

/** The real path of a file in the media folder; undefined when it is missing, leads outside or is a web address. */
export const mediaFile = (folder: Folder, src: string) => {
  if (REMOTE.test(src)) return undefined;
  const file = path.resolve(folder.media, src);
  if (!existsSync(file) || !statSync(file).isFile()) return undefined;
  const real = realpathSync(file);
  return real.startsWith(realpathSync(folder.media) + path.sep) ? real : undefined;
};

const isInMedia = (folder: Folder, src: string) => mediaFile(folder, src) !== undefined;

/** Refuses a video whose files are missing, outside the media folder or on the web when that is off. */
export const assertMedia = (folder: Folder, timeline: Timeline, allowRemote: boolean) => {
  const problems = Object.entries(timeline.assets).flatMap(([id, { src }]) => {
    const field = `assets.${id}.src`;
    if (sampleNameOf(src) !== undefined) return [];
    if (REMOTE.test(src))
      return allowRemote
        ? []
        : [{ path: field, message: "web addresses are off: put the file in the media folder" }];
    if (isInMedia(folder, src)) return [];
    return [{ path: field, message: `"${src}" is not in the media folder` }];
  });
  if (problems.length > 0) throw new TimelineError(problems);
};

type Probe = Pick<MediaTools, "probe">;

/** One file of the media folder: how a video names it, what it is, and its length and size where it has one. */
export type MediaFile = {
  src: string;
  kind: MediaKind;
  seconds?: number;
  width?: number;
  height?: number;
  hasSound?: boolean;
  problem?: string;
};

const describe = async (folder: Folder, file: string, tools: Probe): Promise<MediaFile[]> => {
  const src = file.split(path.sep).join("/");
  const kind = kindOf(file);
  if (!kind) return [];
  if (NOT_PROBED.includes(extensionOf(file))) return [{ src, kind }];
  try {
    const info = await tools.probe(path.join(folder.media, file));
    const soundOnly = kind === VIDEO && info.width === undefined;
    return [
      {
        src,
        kind: soundOnly ? AUDIO : kind,
        seconds: info.duration || undefined,
        width: info.width,
        height: info.height,
        hasSound: info.hasAudio,
      },
    ];
  } catch {
    return [{ src, kind, problem: "this file could not be read" }];
  }
};

/** Files a video can use by name, with length and size where they have one. */
export const listMedia = async (folder: Folder, tools: Probe) => {
  const files = readdirSync(folder.media, { recursive: true, encoding: "utf8" })
    .filter((file) => kindOf(file) !== undefined && isInMedia(folder, file))
    .sort();
  const media: MediaFile[] = [];
  for (let i = 0; i < files.length; i += PROBES_AT_ONCE) {
    const batch = files.slice(i, i + PROBES_AT_ONCE);
    media.push(...(await Promise.all(batch.map((f) => describe(folder, f, tools)))).flat());
  }
  return { folder: folder.media, media, samples: SAMPLE_MEDIA.map((name) => `sample:${name}`) };
};

/** A file that is not a picture, clip, sound or caption file a video can use. */
export class UnusableMedia extends Error {
  constructor(name: string) {
    super(`"${name}" is not a picture, clip, sound or caption file that can be used`);
    this.name = "UnusableMedia";
  }
}

const NOT_IN_FILE_NAMES = /[<>:"/\\|?*\p{Cc}]/gu;

const freeName = (folder: Folder, name: string) => {
  const { name: stem, ext } = path.parse(name);
  let next = name;
  for (let n = 2; existsSync(path.join(folder.media, next)); n++) next = `${stem}-${n}${ext}`;
  return next;
};

/** Copies a file into the media folder under a free name; an unfinished or unreadable one leaves nothing behind. */
export const saveMedia = async (
  folder: Folder,
  name: string,
  body: AsyncIterable<Uint8Array>,
  tools: Probe,
): Promise<MediaFile> => {
  const wanted = name.replace(NOT_IN_FILE_NAMES, "-").trim();
  if (wanted.startsWith(".") || kindOf(wanted) === undefined) throw new UnusableMedia(name);
  const draft = path.join(folder.media, `.${crypto.randomUUID()}.part`);
  try {
    await pipeline(Readable.from(body), createWriteStream(draft, { flags: "wx" }));
    const saved = freeName(folder, wanted);
    const target = path.join(folder.media, saved);
    renameSync(draft, target);
    const [file] = await describe(folder, saved, tools);
    if (file && !file.problem) return file;
    rmSync(target);
    throw new UnusableMedia(name);
  } finally {
    rmSync(draft, { force: true });
  }
};
