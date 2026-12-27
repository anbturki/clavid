import path from "node:path";
import { expandHome, portSchema, type Settings } from "./settings";

const YES = /^y(es)?$/i;

// Bun's prompt gives null when only Enter is pressed.
const askText = (question: string, current: string) =>
  prompt(`${question} [${current}]`)?.trim() || current;

const askYesNo = (question: string, current: boolean) =>
  YES.test(askText(`${question} (yes or no)`, current ? "yes" : "no"));

const askPort = (current: number): number => {
  const port = portSchema.safeParse(askText("Port for the editor", String(current)));
  if (port.success) return port.data;
  process.stdout.write("Use a number from 1 to 65535.\n");
  return askPort(current);
};

const askFolder = (current: string) =>
  path.resolve(expandHome(askText("Folder for your videos", current)));

/** Asks for the settings people change most; the programs stay as they are in the file. */
export const askSettings = (current: Settings): Settings => ({
  ...current,
  folder: askFolder(current.folder),
  port: askPort(current.port),
  openBrowser: askYesNo("Open the browser when Clavid starts?", current.openBrowser),
  allowRemoteMedia: askYesNo(
    "Let videos use pictures, clips and sound from web addresses?",
    current.allowRemoteMedia,
  ),
});
