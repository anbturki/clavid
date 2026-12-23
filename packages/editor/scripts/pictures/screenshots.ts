import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { $ } from "bun";
import { type Browser, chromium, type Page } from "playwright-core";
import { startEditor } from "../../server/server";
import { demoFolder } from "./demo-folder";

const OUT = path.resolve(import.meta.dir, "../../../../docs/pictures");
const VIEW = { width: 1600, height: 1000 };
const SHARPNESS = 2;
const AT_ONCE = 4;
const STEP_TIMEOUT_MS = 6000;

type Shot = {
  name: string;
  /** The address after the editor's own, such as `?video=starfall`. */
  open: string;
  /** Where the playhead stands, in seconds. */
  at?: number;
  light?: boolean;
  view?: { width: number; height: number };
  prepare?: (page: Page) => Promise<void>;
};

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).first();

const readTime = async (page: Page, fps = 30) => {
  const text = await page.locator("text=/^\\d\\d:\\d\\d:\\d\\d:\\d\\d$/").first().innerText();
  const [h = 0, m = 0, s = 0, f = 0] = text.split(":").map(Number);
  return h * 3600 + m * 60 + s + f / fps;
};

/** Shows the whole timeline, then clicks the ruler where `seconds` is. */
const seek = async (page: Page, seconds: number) => {
  await page.getByLabel("Show the whole timeline (Shift+Z)").click();
  await page.waitForTimeout(300);
  const lanes = await page.locator("#timeline-lanes").boundingBox();
  if (!lanes) throw new Error("The timeline is not on the page");
  const ruler = lanes.y + 14;
  const clickAt = async (x: number) => {
    await page.mouse.click(x, ruler);
    await page.waitForTimeout(250);
    return readTime(page);
  };
  const [left, right] = [lanes.x + 300, lanes.x + 800];
  const [early, late] = [await clickAt(left), await clickAt(right)];
  await clickAt(left + ((seconds - early) / (late - early)) * (right - left));
};

const shots: readonly Shot[] = [
  { name: "editor", open: "?video=postcards-from-space&clip=title&layer=headline", at: 2.6 },
  { name: "videos", open: "" },
  { name: "add", open: "?video=postcards-from-space&panel=add", at: 7 },
  { name: "captions", open: "?video=postcards-from-space&clip=words", at: 11 },
  {
    name: "track-menu",
    open: "?video=postcards-from-space&clip=pillars",
    at: 10.6,
    prepare: (page) => button(page, "Track V2 options").click(),
  },
  { name: "layers", open: "?video=product-launch&panel=layers", at: 11 },
  {
    name: "keyframes",
    open: "?video=history-timeline",
    at: 25.4,
    prepare: (page) => button(page, /^Show the layers of/).click(),
  },
  { name: "fantasy-battle", open: "?video=crystal-turn", at: 6 },
  { name: "racing", open: "?video=neon-kart", at: 9 },
  { name: "tall-video", open: "?video=rival", at: 5 },
  { name: "square-video", open: "?video=meet-the-team", at: 11 },
  {
    name: "guides",
    open: "?video=ramen-60",
    at: 7,
    prepare: async (page) => {
      await button(page, "Grid").click();
      await button(page, "Safe areas").click();
    },
  },
  { name: "export", open: "?video=postcards-from-space&export=1" },
  {
    name: "full-screen",
    open: "?video=product-launch",
    at: 11,
    prepare: (page) => button(page, "Full screen").click(),
  },
  {
    name: "light",
    open: "?video=postcards-from-space&clip=title&layer=headline",
    at: 2.6,
    light: true,
  },
  { name: "light-layers", open: "?video=chart-race&panel=layers", at: 9, light: true },
  {
    name: "small-window",
    open: "?video=postcards-from-space&panel=details&clip=pillars",
    at: 11,
    view: { width: 1100, height: 800 },
  },
];

const take = async (browser: Browser, url: string, shot: Shot) => {
  const page = await browser.newPage({
    viewport: shot.view ?? VIEW,
    deviceScaleFactor: SHARPNESS,
  });
  page.setDefaultTimeout(STEP_TIMEOUT_MS);
  if (shot.light)
    await page.addInitScript(() => localStorage.setItem("clavid.editor-theme", "light"));
  await page.goto(url + shot.open);
  await page.waitForTimeout(2500);
  if (shot.at !== undefined) await seek(page, shot.at);
  await shot.prepare?.(page);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1500);
  const png = path.join(OUT, `${shot.name}.png`);
  await page.screenshot({ path: png });
  await page.close();
  await $`cwebp -quiet -q 86 ${png} -o ${path.join(OUT, `${shot.name}.webp`)}`;
  rmSync(png);
  console.info(shot.name);
};

const wanted = process.argv.slice(2);
const queue = shots.filter((shot) => wanted.length === 0 || wanted.includes(shot.name));
mkdirSync(OUT, { recursive: true });
const root = await demoFolder();
const editor = startEditor({ root, port: 0, allowRemote: false, binaries: {} });
const browser = await chromium.launch();
const work = async () => {
  for (let shot = queue.shift(); shot; shot = queue.shift()) await take(browser, editor.url, shot);
};
await Promise.all(Array.from({ length: AT_ONCE }, work));
await browser.close();
await editor.close();
rmSync(root, { recursive: true });
