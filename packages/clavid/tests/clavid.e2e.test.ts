import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const CLI = path.resolve(import.meta.dir, "../src/cli.ts");
const PORT = 3947;
const E2E_TIMEOUT_MS = 90_000;
const START_TIMEOUT_MS = 60_000;
const temp = mkdtempSync(path.join(tmpdir(), "clavid-"));
const root = path.join(temp, "videos");
const settingsFile = path.join(temp, "settings", "settings.json");
process.env.CLAVID_SETTINGS = settingsFile;
const editor = Bun.spawn([process.execPath, CLI, root, "--no-open", "--port", String(PORT)], {
  env: process.env,
  stdout: "pipe",
  stderr: "inherit",
});
const agent = new Client({ name: "test", version: "1.0.0" });

const runClavid = (...args: string[]) =>
  Bun.spawnSync([process.execPath, CLI, ...args], { env: process.env });

const waitUntilOpen = async () => {
  let printed = "";
  const decoder = new TextDecoder();
  for await (const chunk of editor.stdout) {
    printed += decoder.decode(chunk);
    if (printed.includes("Ctrl+C")) return printed;
  }
  throw new Error(`the editor stopped: ${printed}`);
};

beforeAll(async () => {
  const printed = await waitUntilOpen();
  expect(printed).toContain(`"${root}"`);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  await agent.connect(
    new StdioClientTransport({ command: process.execPath, args: [CLI, "mcp", root], env }),
  );
}, START_TIMEOUT_MS);

afterAll(async () => {
  await agent.close();
  editor.kill();
  await editor.exited;
  rmSync(temp, { recursive: true, force: true });
});

test(
  "one command opens a new folder with a starter video, and an agent's edit reaches the editor",
  async () => {
    const saved = `http://127.0.0.1:${PORT}/videos/kinetic-quote`;
    expect(await (await fetch(saved)).json()).toMatchObject({ revision: 1 });

    const edits = [{ op: "update_canvas", input: { durationInFrames: 300 } }];
    const input = { name: "kinetic-quote", edits, expectRevision: 1, label: "Make it longer" };
    const edited = await agent.callTool({ name: "edit_video", arguments: input });
    expect(edited.isError).not.toBe(true);
    expect(await (await fetch(saved)).json()).toMatchObject({
      revision: 2,
      timeline: { durationInFrames: 300 },
    });

    const again = runClavid(root, "--no-open", "--port", String(PORT));
    expect(again.exitCode).toBe(1);
    expect(again.stderr.toString()).toContain("already in use");

    const frame = await agent.callTool({
      name: "render_frame",
      arguments: { name: "kinetic-quote", frame: 30 },
    });
    expect(frame.content.some((part) => part.type === "image")).toBe(true);
  },
  E2E_TIMEOUT_MS,
);

test("saved settings are used without flags, and a wrong one is named", () => {
  const saved = runClavid("setup", root, "--port", String(PORT), "--no-open");
  expect(saved.exitCode).toBe(0);
  expect(JSON.parse(readFileSync(settingsFile, "utf8"))).toMatchObject({
    folder: root,
    port: PORT,
    openBrowser: false,
  });

  const started = runClavid();
  expect(started.stderr.toString()).toContain(`Port ${PORT} is already in use`);

  writeFileSync(settingsFile, JSON.stringify({ prot: PORT }));
  const refused = runClavid();
  expect(refused.exitCode).toBe(1);
  expect(refused.stderr.toString()).toContain("prot");
});
