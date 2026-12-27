import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { DEFAULT_PORT } from "clavid-editor/server";
import { z } from "zod";

const CONFIG_HOME = process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config");
const HOME_PREFIX = /^~(?=$|[\\/])/;
const HIGHEST_PORT = 65535;

/** In the home folder, not beside the videos: a folder from someone else must not choose which programs run. */
export const SETTINGS_FILE = path.resolve(
  process.env.CLAVID_SETTINGS || path.join(CONFIG_HOME, "clavid", "settings.json"),
);

/** An agent started outside this terminal does not have its variables. */
export const usesOtherSettingsFile = Boolean(
  process.env.CLAVID_SETTINGS || process.env.XDG_CONFIG_HOME,
);

export const expandHome = (value: string) => value.replace(HOME_PREFIX, homedir());

const fullPath = z
  .string()
  .transform(expandHome)
  .refine((value) => path.isAbsolute(value), "Write the full path, or start it with ~/");
const program = z.string().min(1).transform(expandHome).optional();

export const portSchema = z.coerce.number().int().min(1).max(HIGHEST_PORT);

const settingsSchema = z.strictObject({
  folder: fullPath.default(path.join(homedir(), "Clavid")),
  port: portSchema.default(DEFAULT_PORT),
  openBrowser: z.boolean().default(true),
  allowRemoteMedia: z.boolean().default(false),
  ffmpeg: program,
  ffprobe: program,
  chromium: program,
});
export type Settings = z.infer<typeof settingsSchema>;

const parseFile = (): unknown => {
  try {
    return JSON.parse(readFileSync(SETTINGS_FILE, "utf8"));
  } catch (error) {
    throw new Error(`Clavid cannot read ${SETTINGS_FILE}: it is not valid JSON.`, { cause: error });
  }
};

export const readSettings = (): Settings => {
  const saved = existsSync(SETTINGS_FILE) ? parseFile() : {};
  const result = settingsSchema.safeParse(saved);
  if (result.success) return result.data;
  throw new Error(`Please correct ${SETTINGS_FILE}:\n${z.prettifyError(result.error)}`);
};

export const saveSettings = (settings: Settings) => {
  mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
  writeFileSync(SETTINGS_FILE, `${JSON.stringify(settings, null, 2)}\n`);
};

/** The engine reads these variables; one that is already set wins over the file. */
export const usePrograms = ({ ffmpeg, ffprobe, chromium }: Settings) => {
  if (ffmpeg) process.env.CLAVID_FFMPEG ||= ffmpeg;
  if (ffprobe) process.env.CLAVID_FFPROBE ||= ffprobe;
  if (chromium) process.env.CLAVID_CHROMIUM ||= chromium;
};
