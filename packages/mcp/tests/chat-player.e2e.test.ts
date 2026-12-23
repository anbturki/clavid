import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { type Browser, chromium, type Page } from "playwright-core";
import { serveChat } from "./chat/serve";

const E2E_TIMEOUT_MS = 60_000;
const root = mkdtempSync(path.join(tmpdir(), "clavid-chat-"));
const UI = { "io.modelcontextprotocol/ui": { mimeTypes: [RESOURCE_MIME_TYPE] } };

const connect = async (extensions?: typeof UI) => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined),
  );
  const args = [path.resolve(import.meta.dir, "../src/cli.ts"), root];
  const client = new Client(
    { name: "test chat", version: "1.0.0" },
    { capabilities: { extensions } },
  );
  await client.connect(new StdioClientTransport({ command: process.execPath, args, env }));
  return client;
};

const VIDEO = {
  version: 1,
  width: 640,
  height: 360,
  fps: 30,
  durationInFrames: 60,
  assets: {
    photo: { src: "sample:landscape.jpg" },
    clip: { src: "sample:clip.mp4" },
    words: { src: "words.srt" },
  },
  tracks: [
    {
      id: "back",
      clips: [
        { id: "photo", kind: "image", asset: "photo", start: 0, duration: 30 },
        { id: "clip", kind: "video", asset: "clip", start: 30, duration: 30 },
      ],
    },
    {
      id: "front",
      clips: [
        { id: "title", kind: "text", label: "Title", text: "Hello", start: 0, duration: 60 },
        { id: "words", kind: "subtitle", asset: "words", start: 0, duration: 60 },
      ],
    },
  ],
};

let client: Client;
let browser: Browser;
let page: Page;
let chat: Awaited<ReturnType<typeof serveChat>>;
const blocked: string[] = [];

beforeAll(async () => {
  client = await connect(UI);
  writeFileSync(
    path.join(root, "media", "words.srt"),
    "1\n00:00:00,000 --> 00:00:02,000\nCaption line\n",
  );
  chat = await serveChat();
  browser = await chromium.launch();
  page = await browser.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") blocked.push(message.text());
  });
  await page.exposeFunction("listTools", async () => (await client.listTools()).tools);
  await page.exposeFunction("readResource", (uri: string) => client.readResource({ uri }));
  await page.exposeFunction("callTool", (name: string, args: Record<string, unknown>) =>
    client.callTool({ name, arguments: args }),
  );
}, E2E_TIMEOUT_MS);
afterAll(async () => {
  await browser?.close();
  await chat?.stop();
  await client?.close();
  rmSync(root, { recursive: true, force: true });
});

test(
  "a video plays in the chat with its files, and follows edits",
  async () => {
    await client.callTool({ name: "save_video", arguments: { name: "hello", video: VIDEO } });
    await page.goto(chat.url);
    await page.evaluate(() => window.showTool("show_video", { name: "hello" }));
    const view = page.frameLocator("iframe").frameLocator("iframe");
    await view.getByText("Hello").waitFor();
    await view.getByText("Caption line").waitFor();

    const position = view.getByLabel("Position in the video");
    await view.getByRole("button", { name: "Pause" }).click();
    await position.fill("10");
    const width = await view
      .locator(".stage img")
      .evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(width).toBeGreaterThan(0);
    await position.fill("45");
    await view.locator("video").evaluate(async (video: HTMLVideoElement) => {
      while (video.readyState < video.HAVE_CURRENT_DATA)
        await new Promise((r) => setTimeout(r, 50));
    });
    expect(JSON.stringify(await page.evaluate(() => window.told))).toContain("Title");

    const edits = [{ op: "update_clip", input: { clipId: "title", set: { text: "Changed" } } }];
    await client.callTool({ name: "edit_video", arguments: { name: "hello", edits } });
    await view.getByText("Changed").waitFor();
    expect(await position.inputValue()).toBe("45");
    expect(blocked).toEqual([]);
  },
  E2E_TIMEOUT_MS,
);

test("an app that cannot show a player is told so, and a page reads only the video's own files", async () => {
  const plain = await connect();
  const answer = await plain.callTool({ name: "show_video", arguments: { name: "hello" } });
  await plain.close();
  expect(JSON.stringify(answer.structuredContent)).toContain("cannot play videos");
  const other = { name: "hello", asset: "../timelines/hello.json" };
  expect((await client.callTool({ name: "player_media", arguments: other })).isError).toBe(true);

  let asked = 0;
  const web = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => new Response(`${++asked}`),
  });
  const assets = { ...VIDEO.assets, words: { src: `${web.url}words.srt` } };
  const lookalike = path.join(root, "media", assets.words.src);
  mkdirSync(path.dirname(lookalike), { recursive: true });
  writeFileSync(lookalike, "");
  const video = { ...VIDEO, assets };
  await client.callTool({ name: "save_video", arguments: { name: "web", video } });
  const read = await client.callTool({ name: "player_video", arguments: { name: "web" } });
  await web.stop(true);
  expect(read.isError).toBeFalsy();
  expect(asked).toBe(0);
});
