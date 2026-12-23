import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import { configFromEnv, installBrowser } from "clavid-engine";
import { openFolder } from "clavid-mcp/workspace";

const STARTER_DIR = path.resolve(import.meta.dir, "../starter");
const FFMPEG_INSTALL: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "brew install ffmpeg",
  linux: "sudo apt install ffmpeg",
  win32: "winget install ffmpeg",
};
const FFMPEG_PAGE = "https://ffmpeg.org/download.html";

const checkFfmpeg = () => {
  const { ffmpeg = "ffmpeg", ffprobe = "ffprobe" } = configFromEnv();
  if (Bun.which(ffmpeg) && Bun.which(ffprobe)) return;
  const command = FFMPEG_INSTALL[process.platform];
  const how = command ? `Install it with: ${command}` : `Get it from ${FFMPEG_PAGE}`;
  throw new Error(`Clavid needs ffmpeg to make video files. ${how}\nThen start Clavid again.`);
};

/** What a video needs on this computer: ffmpeg, and the browser that draws the pictures. */
export const checkTools = async () => {
  checkFfmpeg();
  if (configFromEnv().chromium === undefined) await installBrowser();
};

/** A new folder starts with one example video; a folder that already exists is left as it is. */
export const prepareFolder = (root: string) => {
  const isNew = !existsSync(root);
  const folder = openFolder(root);
  if (isNew) cpSync(STARTER_DIR, folder.timelines, { recursive: true });
};
