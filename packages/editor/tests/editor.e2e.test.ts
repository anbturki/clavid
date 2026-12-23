import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createTimelines, openFolder } from "clavid-mcp/workspace";
import { type Browser, chromium } from "playwright-core";
import { APP_DIR, startEditor } from "../server/server";

const E2E_TIMEOUT_MS = 90_000;
const VIDEO = {
  version: 1,
  width: 640,
  height: 360,
  fps: 30,
  durationInFrames: 30,
  assets: {},
  tracks: [
    { id: "words", clips: [{ id: "title", kind: "text", start: 0, duration: 30, text: "Hello" }] },
  ],
};

const { CLAVID_CHROMIUM: executablePath, CLAVID_FFMPEG, CLAVID_FFPROBE } = process.env;
const root = mkdtempSync(path.join(tmpdir(), "clavid-editor-"));
const folder = openFolder(root);
const agent = createTimelines(folder);
let editor: ReturnType<typeof startEditor>;
let browser: Browser;

beforeAll(async () => {
  if (!existsSync(APP_DIR)) throw new Error("run `bun run build` before the tests");
  writeFileSync(path.join(folder.timelines, "hello.json"), JSON.stringify(VIDEO));
  editor = startEditor({
    root,
    port: 0,
    allowRemote: false,
    binaries: { ffmpeg: CLAVID_FFMPEG, ffprobe: CLAVID_FFPROBE, chromium: executablePath },
  });
  browser = await chromium.launch({ executablePath });
});
afterAll(async () => {
  await browser?.close();
  await editor?.close();
  rmSync(root, { recursive: true, force: true });
});

const textOf = (name: string) => {
  const [clip] = agent.read(name).timeline.tracks[0]?.clips ?? [];
  return clip?.kind === "text" ? clip.text : undefined;
};

test(
  "a person edits, sees an agent's change arrive, undoes it and exports",
  async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(editor.url);
    await page.getByRole("link", { name: "Hello" }).click();
    await page.goto(`${page.url()}&clip=title`);

    const words = page.getByRole("textbox", { name: "Text", exact: true });
    const preview = page.frameLocator('iframe[title="Video preview"]').first();
    await words.fill("Edited by hand");
    await words.blur();
    await preview.getByText("Edited by hand").waitFor();
    expect(textOf("hello")).toBe("Edited by hand");

    const change = {
      op: "update_clip" as const,
      input: { clipId: "title", set: { text: "By an agent" } },
    };
    agent.edit("hello", [change], "New title");
    await preview.getByText("By an agent").waitFor();
    await page.getByRole("button", { name: "Undo" }).click();
    await preview.getByText("Edited by hand").waitFor();
    expect(textOf("hello")).toBe("Edited by hand");

    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Export" }).click();
    await page.getByRole("link", { name: "Download" }).waitFor({ timeout: E2E_TIMEOUT_MS });
    expect(readdirSync(folder.renders)).toHaveLength(1);
  },
  E2E_TIMEOUT_MS,
);

test("other websites and files outside media are refused", async () => {
  const status = async (route: string, headers: Record<string, string> = {}) =>
    (await fetch(new URL(route, editor.url), { headers })).status;
  expect(await status("/videos")).toBe(200);
  expect(await status("/videos", { host: "example.com" })).toBe(403);
  expect(await status("/videos", { origin: "https://example.com" })).toBe(403);
  expect(await status("/videos", { "sec-fetch-site": "cross-site" })).toBe(403);
  expect(await status(`/media/${encodeURIComponent("../timelines/hello.json")}`)).toBe(404);
});
