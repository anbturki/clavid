#!/usr/bin/env bun
import path from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_PORT, runEditor } from "./run";

const USAGE_EXIT_CODE = 2;
const USAGE = `Usage: clavid-editor <folder> [--port ${DEFAULT_PORT}] [--allow-remote-media]

Opens the videos in <folder> in your browser. Nothing leaves this computer.
Videos are in timelines/, exports go to renders/, and your own files belong in media/.

--allow-remote-media lets a video use pictures, clips and sound from web addresses.
CLAVID_FFMPEG, CLAVID_FFPROBE and CLAVID_CHROMIUM override the binaries used.`;

const print = (line: string) => process.stdout.write(`${line}\n`);
const printError = (line: string) => process.stderr.write(`${line}\n`);

const readArguments = () =>
  parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      port: { type: "string", default: String(DEFAULT_PORT) },
      "allow-remote-media": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

const main = () => {
  const { values, positionals } = readArguments();
  const [root] = positionals;
  if (values.help) return print(USAGE);
  const port = Number(values.port);
  if (!root || !Number.isInteger(port)) {
    printError(USAGE);
    process.exitCode = USAGE_EXIT_CODE;
    return;
  }
  const url = runEditor(root, port, values["allow-remote-media"]);
  print(`Editing ${path.resolve(root)}`);
  print(`Open ${url}`);
};

try {
  main();
} catch (error) {
  printError(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
