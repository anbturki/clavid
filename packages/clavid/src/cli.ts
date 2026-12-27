#!/usr/bin/env bun
import path from "node:path";
import { parseArgs } from "node:util";
import { runEditor } from "clavid-editor/server";
import { serveFolder } from "clavid-mcp/stdio";
import { version } from "../package.json";
import { askSettings } from "./ask-settings";
import { openPage } from "./open-page";
import { checkTools, prepareFolder } from "./prepare";
import {
  portSchema,
  readSettings,
  SETTINGS_FILE,
  type Settings,
  saveSettings,
  usePrograms,
  usesOtherSettingsFile,
} from "./settings";

const MCP_COMMAND = "mcp";
const SETUP_COMMAND = "setup";
const USAGE_EXIT_CODE = 2;
const USAGE = `Usage:
  clavid [folder]        Open the editor in your browser
  clavid mcp [folder]    Connect an AI agent (your agent runs this one itself)
  clavid setup [folder]  Choose your folder, port and other settings once, and save them

  --port <number>        Use another port for the editor
  --no-open              Do not open the browser
  --allow-remote-media   Let videos use pictures, clips and sound from web addresses
  --version, --help

Settings are saved in ${SETTINGS_FILE}
What you type here is used instead of the saved settings.
CLAVID_FFMPEG, CLAVID_FFPROBE and CLAVID_CHROMIUM override the programs used.`;

const print = (line: string) => process.stdout.write(`${line}\n`);
const printError = (line: string) => process.stderr.write(`${line}\n`);

const readArguments = () =>
  parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      port: { type: "string" },
      "no-open": { type: "boolean" },
      "allow-remote-media": { type: "boolean" },
      version: { type: "boolean", short: "v", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

/** What a person pastes into their agent's settings to connect it to this folder. */
const agentSettings = (root: string, allowRemote: boolean, saved: Settings) => {
  const args = ["clavid", MCP_COMMAND];
  if (root !== saved.folder) args.push(root);
  if (allowRemote !== saved.allowRemoteMedia) args.push("--allow-remote-media");
  const env = usesOtherSettingsFile ? { CLAVID_SETTINGS: SETTINGS_FILE } : undefined;
  return JSON.stringify({ mcpServers: { clavid: { command: "bunx", args, env } } }, null, 2);
};

const isPortTaken = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "EADDRINUSE";

const openEditor = (root: string, port: number, allowRemote: boolean) => {
  try {
    return runEditor(root, port, allowRemote);
  } catch (error) {
    if (!isPortTaken(error)) throw error;
    const message = [
      `Port ${port} is already in use. Clavid may be open already: http://127.0.0.1:${port}/`,
      "To open a second one, add --port with another number.",
    ].join("\n");
    throw new Error(message, { cause: error });
  }
};

/** Questions in a terminal; without one, what was typed after the command is saved as it is. */
const setUp = (current: Settings) => {
  const settings = process.stdin.isTTY ? askSettings(current) : current;
  saveSettings(settings);
  print(`Saved in ${SETTINGS_FILE}`);
  print("Start Clavid with: bunx clavid");
};

const main = async () => {
  const { values, positionals } = readArguments();
  if (values.help) return print(USAGE);
  if (values.version) return print(version);
  const command = [MCP_COMMAND, SETUP_COMMAND].find((name) => name === positionals[0]);
  const folders = command ? positionals.slice(1) : positionals;
  const typedPort = portSchema.optional().safeParse(values.port);
  if (folders.length > 1 || !typedPort.success) {
    printError(USAGE);
    process.exitCode = USAGE_EXIT_CODE;
    return;
  }
  const saved = readSettings();
  const root = path.resolve(folders[0] ?? saved.folder);
  const port = typedPort.data ?? saved.port;
  const allowRemote = values["allow-remote-media"] ?? saved.allowRemoteMedia;
  const openBrowser = values["no-open"] ? false : saved.openBrowser;
  if (command === SETUP_COMMAND) {
    return setUp({ ...saved, folder: root, port, openBrowser, allowRemoteMedia: allowRemote });
  }
  usePrograms(saved);
  if (command === MCP_COMMAND) {
    // Not awaited: agents give up on a server that is slow to answer, and only pictures and exports need the tools.
    checkTools().catch((error: Error) => printError(error.message));
    return serveFolder(root, allowRemote);
  }

  await checkTools();
  prepareFolder(root);
  const url = openEditor(root, port, allowRemote);
  print(`Clavid is open at ${url}`);
  print(`Your videos are in ${root}`);
  print("\nTo connect your AI agent, add this to its MCP settings:\n");
  print(agentSettings(root, allowRemote, saved));
  print("\nPress Ctrl+C to stop.");
  if (openBrowser) openPage(url);
};

try {
  await main();
} catch (error) {
  printError(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
