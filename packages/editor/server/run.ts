import { existsSync } from "node:fs";
import { configFromEnv } from "clavid-engine";
import { APP_DIR, startEditor } from "./server";

export const DEFAULT_PORT = 3940;

/** Opens the editor for one folder until the person stops it, and returns its address. */
export const runEditor = (root: string, port: number, allowRemote: boolean) => {
  if (!existsSync(APP_DIR)) throw new Error('Run "bun run build" once before you open the editor.');
  const editor = startEditor({ root, port, allowRemote, binaries: configFromEnv() });

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await editor.close();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return editor.url;
};
