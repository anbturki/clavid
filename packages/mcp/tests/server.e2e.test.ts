import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { EXAMPLE_VIDEO } from "../src/guide";

const E2E_TIMEOUT_MS = 90_000;
const POLL_MS = 200;
const root = mkdtempSync(path.join(tmpdir(), "clavid-mcp-"));
const client = new Client({ name: "test", version: "1.0.0" });

beforeAll(async () => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  const args = [path.resolve(import.meta.dir, "../src/cli.ts"), root];
  await client.connect(new StdioClientTransport({ command: process.execPath, args, env }));
});
afterAll(async () => {
  await client.close();
  rmSync(root, { recursive: true, force: true });
});

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result = await client.callTool({ name, arguments: args });
  const [first] = result.content;
  const text = first?.type === "text" ? first.text : "";
  return { failed: result.isError === true, first, text };
};
const read = async (name: string, args: Record<string, unknown> = {}) => {
  const { failed, text } = await call(name, args);
  if (failed) throw new Error(text);
  return JSON.parse(text);
};

test(
  "an agent saves, edits, undoes, looks at and exports a video",
  async () => {
    expect((await call("video_guide")).text).toContain("Example:");
    expect(await read("save_video", { name: "hello", video: EXAMPLE_VIDEO })).toMatchObject({
      revision: 1,
    });
    const edits = [{ op: "update_canvas", input: { durationInFrames: 120 } }];
    await read("edit_video", { name: "hello", edits, expectRevision: 1, label: "Make it longer" });
    expect(await read("undo", { name: "hello" })).toMatchObject({ undone: "Make it longer" });
    await read("redo", { name: "hello" });
    expect(await read("summarize_video", { name: "hello" })).toMatchObject({
      revision: 4,
      durationInFrames: 120,
    });

    const picture = await call("render_frame", { name: "hello", frame: 20, width: 320 });
    expect(picture.first?.type).toBe("image");

    const settings = { quality: "draft", scale: 0.25, range: { from: 0, to: 30 } };
    let render = await read("start_render", { name: "hello", settings });
    while (["queued", "running"].includes(render.status)) {
      await Bun.sleep(POLL_MS);
      render = await read("get_render", { id: render.id });
    }
    expect(render).toMatchObject({ status: "done", done: 30, total: 30 });
    expect(existsSync(render.file)).toBe(true);
  },
  E2E_TIMEOUT_MS,
);

test("an agent starts from an example, with its pictures, and never replaces a video", async () => {
  const start = { name: "my-logo", example: "logo-reveal" };
  expect(await read("start_from_example", start)).toMatchObject({ width: 1080, height: 1080 });
  expect(existsSync(path.join(root, "media", "logo-reveal-flour.jpg"))).toBe(true);
  expect((await call("start_from_example", start)).text).toContain("already a video called");
});

test("a change made by hand is noticed, kept in the history and never overwritten", async () => {
  await read("save_video", { name: "shared", video: EXAMPLE_VIDEO });
  const file = path.join(root, "timelines", "shared.json");
  const document = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...document, background: "#00FF00" }));
  expect(await read("summarize_video", { name: "shared" })).toMatchObject({ revision: 2 });
  writeFileSync(file, JSON.stringify({ ...document, background: "#FF0000" }));

  const edits = [{ op: "update_canvas", input: { fps: 25 } }];
  const stale = await call("edit_video", { name: "shared", edits, expectRevision: 2 });
  expect(stale.failed).toBe(true);
  expect(stale.text).toContain("stale_revision");

  await read("edit_video", { name: "shared", edits, expectRevision: 3 });
  const { timeline } = await read("read_video", { name: "shared" });
  expect(timeline).toMatchObject({ background: "#FF0000", fps: 25 });
  expect((await read("list_history", { name: "shared" })).steps).toHaveLength(3);
});

test("an agent saves a scene and a look, and uses both in another video", async () => {
  const picture = (id: string, asset: string) => ({
    id,
    name: id,
    primitive: "media",
    props: { width: 400, height: 300, asset },
  });
  const scene = {
    id: "card",
    kind: "composition",
    start: 0,
    duration: 60,
    elements: [
      { id: "words", name: "Words", primitive: "text", props: { text: "Old words", width: 900 } },
      picture("photo", "pic"),
    ],
  };
  const from = {
    ...EXAMPLE_VIDEO,
    assets: { pic: { src: "sample:landscape.jpg" }, unused: { src: "sample:clip.mp4" } },
    tracks: [{ id: "t", clips: [scene] }],
  };
  await read("save_video", { name: "from", video: from });
  const slots = [{ name: "headline", label: "Headline", element: "words", property: "text" }];
  const wrong = [{ ...slots[0], element: "nothing" }];
  const save = { video: "from", clipId: "card", name: "Photo card" };
  expect((await call("save_as_template", { ...save, slots: wrong })).text).toContain("slots.0");
  const { id: templateId } = await read("save_as_template", { ...save, slots });
  expect((await read("read_template", { id: templateId })).assets).toEqual({
    pic: { src: "sample:landscape.jpg" },
  });
  const look = { kind: "theme", name: "Night", data: { tokens: { accent: "#00FFAA" } } };
  const { id: styleAssetId } = await read("save_style", { style: look });

  const into = { ...EXAMPLE_VIDEO, assets: { pic: { src: "sample:portrait.jpg" } } };
  await read("save_video", { name: "into", video: into });
  const place = { templateId, start: 10, clipId: "placed", slots: { headline: "New words" } };
  const edits = [
    { op: "insert_template", input: place },
    { op: "apply_style_asset", input: { styleAssetId } },
  ];
  await read("edit_video", { name: "into", edits });
  const { timeline } = await read("read_video", { name: "into" });
  const placed = timeline.tracks.at(-1).clips[0];
  expect(timeline.theme.accent).toBe("#00FFAA");
  expect(placed).toMatchObject({ id: "placed", start: 10, duration: 60, template: "photo-card" });
  expect(placed.elements[0].props.text).toBe("New words");
  expect(timeline.assets[placed.elements[1].props.asset].src).toBe("sample:landscape.jpg");
  expect(timeline.assets.pic.src).toBe("sample:portrait.jpg");

  await read("delete_template", { id: templateId });
  expect((await read("list_templates")).templates).toHaveLength(0);
});

test("an agent cannot reach outside the folder or load remote media", async () => {
  for (const name of ["../escape", "/tmp/escape", "a/b", ".."])
    expect((await call("save_video", { name, video: EXAMPLE_VIDEO })).failed).toBe(true);
  expect(readdirSync(root).sort()).toEqual([
    ".clavid",
    "media",
    "renders",
    "styles",
    "templates",
    "timelines",
  ]);

  for (const [name, src] of [
    ["outside", "../../../../../../etc/hosts"],
    ["remote", "http://127.0.0.1:1/a.png"],
  ]) {
    const clip = { id: "c", kind: "image", asset: "a", start: 0, duration: 90 };
    const video = {
      ...EXAMPLE_VIDEO,
      assets: { a: { src } },
      tracks: [{ id: "t", clips: [clip] }],
    };
    await read("save_video", { name, video });
    for (const tool of ["render_frame", "start_render"]) {
      const { failed, text } = await call(tool, { name, frame: 0 });
      expect(failed).toBe(true);
      expect(text).toContain("assets.a.src");
    }
  }
});
