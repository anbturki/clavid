#!/usr/bin/env bun
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_PORT, runEditor } from "clavid-editor/server";
import { serveFolder } from "clavid-mcp/stdio";
import { version } from "../package.json";
import { openPage } from "./open-page";
import { checkTools, prepareFolder } from "./prepare";

const MCP_COMMAND = "mcp";
const DEFAULT_FOLDER = path.join(homedir(), "Clavid");
const USAGE_EXIT_CODE = 2;
const USAGE = `Usage:
  clavid [folder]        Open the editor in your browser
  clavid mcp [folder]    Connect an AI agent (your agent runs this one itself)

Videos are kept in ${DEFAULT_FOLDER}, or in the folder you name.

  --port <number>        Use another port for the editor (default ${DEFAULT_PORT})
  --no-open              Do not open the browser
  --allow-remote-media   Let videos use pictures, clips and sound from web addresses
  --version, --help

CLAVID_FFMPEG, CLAVID_FFPROBE and CLAVID_CHROMIUM override the programs used.`;

const print = (line: string) => process.stdout.write(`${line}\n`);
const printError = (line: string) => process.stderr.write(`${line}\n`);

const readArguments = () =>
  parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      port: { type: "string", default: String(DEFAULT_PORT) },
      "no-open": { type: "boolean", default: false },
      "allow-remote-media": { type: "boolean", default: false },
      version: { type: "boolean", short: "v", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

/** What a person pastes into their agent's settings to connect it to this folder. */
const agentSettings = (root: string, allowRemote: boolean) => {
  const args = ["clavid", MCP_COMMAND];
  if (root !== DEFAULT_FOLDER) args.push(root);
  if (allowRemote) args.push("--allow-remote-media");
  return JSON.stringify({ mcpServers: { clavid: { command: "bunx", args } } }, null, 2);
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

const main = async () => {
  const { values, positionals } = readArguments();
  if (values.help) return print(USAGE);
  if (values.version) return print(version);
  const isAgent = positionals[0] === MCP_COMMAND;
  const folders = isAgent ? positionals.slice(1) : positionals;
  const port = Number(values.port);
  if (folders.length > 1 || !Number.isInteger(port)) {
    printError(USAGE);
    process.exitCode = USAGE_EXIT_CODE;
    return;
  }
  const root = path.resolve(folders[0] ?? DEFAULT_FOLDER);
  const allowRemote = values["allow-remote-media"];
  if (isAgent) {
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
  print(agentSettings(root, allowRemote));
  print("\nPress Ctrl+C to stop.");
  if (!values["no-open"]) openPage(url);
};

try {
  await main();
} catch (error) {
  printError(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
