#!/usr/bin/env bun
import { parseArgs } from "node:util";
import { serveFolder } from "./stdio";

const USAGE = `Usage: clavid-mcp <folder> [--allow-remote-media]

Serves the videos in <folder> to your AI agent over MCP (stdio).
Videos are saved in timelines/, exports go to renders/, and your own files belong in media/.

--allow-remote-media lets a video use pictures, clips and sound from web addresses.
CLAVID_FFMPEG, CLAVID_FFPROBE and CLAVID_CHROMIUM override the binaries used.`;
const USAGE_EXIT_CODE = 2;

const printError = (line: string) => process.stderr.write(`${line}\n`);

const readArguments = () =>
  parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      "allow-remote-media": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

const main = () => {
  const { values, positionals } = readArguments();
  const [root] = positionals;
  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    return;
  }
  if (!root) {
    printError(USAGE);
    process.exitCode = USAGE_EXIT_CODE;
    return;
  }
  serveFolder(root, values["allow-remote-media"]);
};

try {
  main();
} catch (error) {
  printError(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
