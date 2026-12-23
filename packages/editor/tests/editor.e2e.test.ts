import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createTimelines, openFolder } from "clavid-mcp/workspace";
import { type Browser, chromium } from "playwright-core";
import { APP_DIR, startEditor } from "../server/server";

const E2E_TIMEOUT_MS = 90_000;
const SAVE_TIMEOUT_MS = 5_000;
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

const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="36"><rect width="64" height="36" fill="red"/></svg>`;
const CAPTIONS = "1\n00:00:00,000 --> 00:00:01,000\nHello\n";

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

    writeFileSync(path.join(folder.media, "linked.srt"), CAPTIONS.replace("Hello", "From a file"));
    const linked = { id: "captions", kind: "subtitle", asset: "srt", start: 0, duration: 30 };
    const captioned = {
      ...VIDEO,
      assets: { srt: { src: "linked.srt" } },
      tracks: [{ id: "words", clips: [linked] }],
    };
    writeFileSync(path.join(folder.timelines, "captioned.json"), JSON.stringify(captioned));
    await page.goto(`${editor.url}?video=captioned`);
    await preview.getByText("From a file").waitFor();
    rmSync(path.join(folder.media, "linked.srt"));
  },
  E2E_TIMEOUT_MS,
);

const CUTS = {
  ...VIDEO,
  durationInFrames: 120,
  tracks: [
    {
      id: "low",
      clips: [
        { id: "one", kind: "solid", start: 0, duration: 30, color: "#aa0000", label: "One" },
        { id: "two", kind: "solid", start: 60, duration: 30, color: "#00aa00", label: "Two" },
      ],
    },
    {
      id: "high",
      clips: [
        { id: "top", kind: "solid", start: 90, duration: 30, color: "#0000aa", label: "Top" },
      ],
    },
    {
      id: "fixed",
      locked: true,
      clips: [
        { id: "still", kind: "solid", start: 0, duration: 30, color: "#777777", label: "Still" },
      ],
    },
  ],
};

test(
  "a person moves, trims, splits, copies and deletes clips on the timeline",
  async () => {
    writeFileSync(path.join(folder.timelines, "cuts.json"), JSON.stringify(CUTS));
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(editor.url);
    await page.getByRole("link", { name: "Cuts" }).click();
    const clip = (name: string) => page.locator("#timeline-lanes").getByRole("button", { name });
    const places = () =>
      agent
        .read("cuts")
        .timeline.tracks.map(({ id, clips }) => [
          id,
          ...clips.map((c) => `${c.id} ${c.start}+${c.duration}`).sort(),
        ]);
    const saved = async (expected: string[][]) => {
      for (let left = 50; left > 0 && !Bun.deepEquals(places(), expected); left--)
        await Bun.sleep(100);
      expect(places()).toEqual(expected);
    };
    const drag = async (name: string, grip: "middle" | "right", by: { x: number; y?: number }) => {
      const box = await clip(name).boundingBox();
      if (!box) throw new Error(`${name} is not on screen`);
      const x = grip === "middle" ? box.x + box.width / 2 : box.x + box.width - 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + by.x, y + (by.y ?? 0), { steps: 5 });
      await page.mouse.up();
    };
    const still = ["fixed", "still 0+30"];
    const top = ["high", "top 90+30"];
    const frames = ((await clip("One").boundingBox())?.width ?? 0) / 30;

    await drag("Two", "middle", { x: -28 * frames });
    await saved([["low", "one 0+30", "two 30+30"], top, still]);
    await drag("Two", "right", { x: 20 * frames });
    await saved([["low", "one 0+30", "two 30+50"], top, still]);
    await drag("One", "middle", { x: 0, y: -32 });
    await saved([["low", "two 30+50"], ["high", "one 0+30", "top 90+30"], still]);
    await drag("Still", "middle", { x: 40 * frames });
    await page.keyboard.press("Delete");
    await page.getByRole("button", { name: "Undo" }).click();
    await saved([["low", "one 0+30", "two 30+50"], top, still]);

    await clip("One").click();
    const lanes = await page.locator("#timeline-lanes").boundingBox();
    const one = await clip("One").boundingBox();
    await page.mouse.click((one?.x ?? 0) + 10 * frames, (lanes?.y ?? 0) + 10);
    await page.locator('button[aria-label^="Split"]:enabled').waitFor();
    await page.keyboard.press("s");
    await saved([["low", "one 0+10", "one-2 10+20", "two 30+50"], top, still]);
    await page.getByRole("button", { name: "Duplicate" }).click();
    await saved([["low", "one 0+10", "one-2 10+20", "one-3 80+10", "two 30+50"], top, still]);
    await clip("Two").click();
    await page.keyboard.press("Delete");
    await saved([["low", "one 0+10", "one-2 10+20", "one-3 80+10"], top, still]);
  },
  E2E_TIMEOUT_MS,
);

test(
  "a person adds a title and their own files, and drags one onto the timeline",
  async () => {
    const empty = { ...VIDEO, durationInFrames: 120, tracks: [] };
    writeFileSync(path.join(folder.timelines, "blank.json"), JSON.stringify(empty));
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(editor.url);
    await page.getByRole("link", { name: "Blank" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    const lanes = page.locator("#timeline-lanes");

    await page.getByRole("button", { name: "Title", exact: true }).click();
    await lanes.getByRole("button", { name: "Title", exact: true }).waitFor();
    await page.getByLabel("Files to add").setInputFiles([
      { name: "red.svg", mimeType: "image/svg+xml", buffer: Buffer.from(PICTURE) },
      { name: "words.srt", mimeType: "text/plain", buffer: Buffer.from(CAPTIONS) },
      { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("no") },
    ]);
    await page.getByText("notes.txt: That file can't be used").waitFor();
    await lanes.getByRole("button", { name: "words" }).waitFor();
    await page
      .getByRole("button", { name: "Add red.svg" })
      .dragTo(lanes, { targetPosition: { x: 184 + 4 * 120, y: 150 } });
    await lanes.getByRole("button", { name: "red.svg" }).nth(1).waitFor();

    const { timeline } = agent.read("blank");
    const added = timeline.tracks.flatMap(({ clips }) => clips.map((c) => [c.kind, c.start]));
    expect(added).toEqual([
      ["composition", 0],
      ["image", 0],
      ["subtitle", 0],
      ["image", 120],
    ]);
    expect(readdirSync(folder.media).sort()).toEqual(["red.svg", "words.srt"]);
  },
  E2E_TIMEOUT_MS,
);

test(
  "a person moves and resizes a turned box on the picture",
  async () => {
    const elements = [
      {
        id: "box",
        name: "Box",
        primitive: "shape",
        geometry: "box",
        props: { x: 100, y: 100, width: 120, height: 60, rotation: 90, fill: "#F2B33D" },
      },
    ];
    const clip = { id: "scene", kind: "composition", start: 0, duration: 60, elements };
    const video = { ...VIDEO, durationInFrames: 60, tracks: [{ id: "t", clips: [clip] }] };
    writeFileSync(path.join(folder.timelines, "picture.json"), JSON.stringify(video));
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(editor.url);
    await page.getByRole("link", { name: "Picture" }).click();
    const preview = page.locator('iframe[title="Video preview"]');
    await preview.contentFrame().locator('[data-element="box"]').waitFor();
    const area = await preview.boundingBox();
    if (!area) throw new Error("The preview is not on the page");
    const perPixel = area.width / VIDEO.width;
    const at = (x: number, y: number) => [area.x + x * perPixel, area.y + y * perPixel] as const;
    const drag = async (from: readonly [number, number], to: readonly [number, number]) => {
      await page.keyboard.down("Alt");
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(...to, { steps: 5 });
      await page.mouse.up();
      await page.keyboard.up("Alt");
    };
    const box = () => {
      const [drawn] = agent.read("picture").timeline.tracks[0]?.clips ?? [];
      return drawn?.kind === "composition" ? drawn.elements[0]?.props : undefined;
    };
    const becomes = async (expected: object) => {
      const deadline = Date.now() + SAVE_TIMEOUT_MS;
      while (Date.now() < deadline && !Bun.deepMatch(expected, box() ?? {})) await Bun.sleep(50);
      expect(box()).toMatchObject(expected);
    };

    await drag(at(160, 130), at(260, 180));
    await becomes({ x: 200, y: 150 });
    await page.keyboard.press("Shift+ArrowRight");
    await becomes({ x: 210, y: 150 });
    // Turned a quarter, the box's right edge is at the bottom: pulling it down makes it longer.
    await drag(at(270, 240), at(270, 300));
    await becomes({ x: 180, y: 180, width: 180, height: 60 });
  },
  E2E_TIMEOUT_MS,
);

test(
  "a person makes, renames, copies, deletes and brings back a video",
  async () => {
    const names = () => agent.list().map((video) => video.name);
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(editor.url);
    const choose = async (video: string, action: string) => {
      await page.getByRole("button", { name: `${video} options` }).click();
      await page.getByRole("menuitem", { name: action }).click();
    };

    await page.getByRole("button", { name: "New video" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Hello");
    await page.getByRole("button", { name: "Create" }).click();
    await page.getByText("You already have a video with that name").waitFor();
    await page.getByRole("textbox", { name: "Name" }).fill("Summer trip");
    await page.getByRole("button", { name: "Create" }).click();
    await page.locator('iframe[title="Video preview"]').waitFor();
    expect(agent.read("summer-trip").timeline).toMatchObject({ width: 1920, height: 1080 });

    await page.goto(editor.url);
    await choose("Summer trip", "Rename");
    await page.getByRole("textbox", { name: "Name" }).fill("Winter trip");
    await page.getByRole("button", { name: "Rename" }).click();
    await page.getByRole("link", { name: "Winter trip" }).waitFor();
    await choose("Winter trip", "Make a copy");
    await page.getByRole("link", { name: "Winter trip copy" }).waitFor();
    await choose("Winter trip copy", "Delete");
    await page.getByRole("link", { name: "Winter trip copy" }).waitFor({ state: "detached" });
    expect(names()).toContain("winter-trip");
    expect(names()).not.toContain("winter-trip-copy");
    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByRole("link", { name: "Winter trip copy" }).waitFor();
    expect(names()).toContain("winter-trip-copy");
    expect(names()).not.toContain("summer-trip");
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

const CARD = {
  ...VIDEO,
  assets: { photo: { src: "shelf-red.svg" } },
  tracks: [
    {
      id: "scenes",
      clips: [
        {
          id: "card",
          kind: "composition",
          label: "Card",
          start: 0,
          duration: 30,
          elements: [
            {
              id: "photo",
              name: "Photo",
              primitive: "media",
              props: { width: 320, height: 180, asset: "photo" },
            },
            {
              id: "words",
              name: "Heading",
              primitive: "text",
              props: { width: 600, height: 100, text: "One", color: { token: "accent" } },
            },
          ],
        },
      ],
    },
  ],
};

test(
  "a person saves a scene and a look, and uses both in a video started from an example",
  async () => {
    writeFileSync(path.join(folder.media, "shelf-red.svg"), PICTURE);
    writeFileSync(path.join(folder.media, "shelf-green.svg"), PICTURE.replace("red", "green"));
    writeFileSync(path.join(folder.timelines, "shelf.json"), JSON.stringify(CARD));
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const dialog = page.getByRole("dialog");
    await page.goto(`${editor.url}?video=shelf&clip=card&layer=words&panel=library`);

    await page.getByRole("button", { name: "Save the picked scene" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    const addCard = page.getByRole("button", { name: "Add Card", exact: true });
    await addCard.waitFor();
    const accent = page.getByRole("textbox", { name: "Accent", exact: true });
    await accent.fill("#00FF88");
    await accent.blur();
    await page.getByRole("button", { name: "Save this look" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Use Shelf look" }).waitFor();

    await page.goto(`${editor.url}?new=1`);
    await dialog.getByRole("textbox", { name: "Name" }).fill("From example");
    await dialog.getByText("Logo reveal").click();
    await dialog.getByRole("button", { name: "Create" }).click();
    await page.waitForURL(/video=from-example/);
    expect(existsSync(path.join(folder.media, "logo-reveal-flour.jpg"))).toBe(true);

    await page.getByRole("button", { name: "Library", exact: true }).click();
    await page.getByRole("button", { name: "Use Shelf look" }).click();
    await addCard.click();
    await dialog.getByRole("textbox", { name: "Heading" }).fill("Two");
    await dialog.getByRole("combobox", { name: "Photo" }).click();
    await page.getByRole("option", { name: /shelf-green/ }).click();
    await dialog.getByRole("button", { name: "Add to video" }).click();
    await page
      .frameLocator('iframe[title="Video preview"]')
      .first()
      .getByText("Two", { exact: true })
      .waitFor();

    const { timeline } = agent.read("from-example");
    const card = timeline.tracks.flatMap((track) => track.clips).find((c) => c.label === "Card");
    if (card?.kind !== "composition") throw new Error("the saved scene was not added");
    const [photo, words] = card.elements;
    expect(words?.props.text).toBe("Two");
    expect(timeline.assets[String(photo?.props.asset)]?.src).toBe("shelf-green.svg");
    expect(timeline.theme?.accent).toBe("#00FF88");
  },
  E2E_TIMEOUT_MS,
);
