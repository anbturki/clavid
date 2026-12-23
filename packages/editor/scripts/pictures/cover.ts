import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const PICTURES = path.resolve(import.meta.dir, "../../../../docs/pictures");
const FONTS = path.resolve(import.meta.dir, "../../node_modules/@fontsource-variable");
const SIZE = { width: 1280, height: 640 };
const SHARPNESS = 2;

const font = (family: string, file: string) =>
  `@font-face { font-family: "${family}"; src: url("${pathToFileURL(path.join(FONTS, file))}"); font-weight: 200 800; }`;

const page = `<!doctype html><meta charset="utf-8"><style>
${font("Grotesk", "space-grotesk/files/space-grotesk-latin-wght-normal.woff2")}
${font("Jakarta", "plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2")}
body { margin: 0; width: ${SIZE.width}px; height: ${SIZE.height}px; overflow: hidden; position: relative;
  background: #121314; color: #f4f4f3; font-family: Jakarta; }
.i { position: relative; }
.i::after { content: ""; position: absolute; top: 0.27em; left: 50%; width: 0.2em; height: 0.2em; border-radius: 50%; background: #f2b33d; transform: translateX(-50%); }
.words { z-index: 1; position: absolute; left: 64px; top: 0; bottom: 0; width: 430px; display: flex; flex-direction: column; justify-content: center; gap: 26px; }
.name { font: 600 40px Grotesk; letter-spacing: -0.03em; display: flex; align-items: center; gap: 14px; }
.dot { width: 26px; height: 26px; border-radius: 50%; background: #f2b33d; }
h1 { font: 700 62px/1.02 Grotesk; letter-spacing: -0.035em; margin: 0; }
p { font-size: 21px; line-height: 1.45; margin: 0; color: #a9abb0; }
code { font: 500 20px ui-monospace, Menlo, monospace; color: #f2b33d; }
img { position: absolute; left: 540px; top: 72px; height: 560px; border-radius: 14px; box-shadow: 0 40px 100px #000; }
</style><div class="words"><div class="name"><span class="dot"></span><span>clav<span class="i">ı</span>d</span></div>
<h1>Video your AI agent can edit.</h1>
<p>Free, open source, and on your own computer.</p><code>bunx clavid</code></div>
<img src="${pathToFileURL(path.join(PICTURES, "editor.webp"))}">`;

mkdirSync(PICTURES, { recursive: true });
const html = path.join(PICTURES, "cover.html");
await Bun.write(html, page);
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: SIZE, deviceScaleFactor: SHARPNESS });
await tab.goto(pathToFileURL(html).href);
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: path.join(PICTURES, "cover.jpg"), type: "jpeg", quality: 88 });
await browser.close();
await Bun.file(html).delete();
