import { cpSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { DEMO_VIDEO } from "./demo-video";

const EXAMPLES = path.resolve(import.meta.dir, "../../../../examples/videos");
const HUM = "0.35*(sin(2*PI*110*t)+0.5*sin(2*PI*165*t))*(0.25+0.75*abs(sin(2*PI*0.45*t)))";
const CHIME = "0.5*sin(2*PI*880*t)*exp(-3*t)+0.25*sin(2*PI*1320*t)*exp(-4*t)";

/** A new folder with the example videos and the demo video, as a person's own Clavid folder would look. */
export const demoFolder = async () => {
  const root = mkdtempSync(path.join(tmpdir(), "clavid-pictures-"));
  const timelines = path.join(root, "timelines");
  const media = path.join(root, "media");
  mkdirSync(timelines);
  mkdirSync(media);
  for (const file of readdirSync(EXAMPLES))
    cpSync(path.join(EXAMPLES, file), path.join(file.endsWith(".json") ? timelines : media, file));
  writeFileSync(
    path.join(timelines, "postcards-from-space.json"),
    JSON.stringify(DEMO_VIDEO, null, 2),
  );
  const sound = (expression: string, length: number, name: string) =>
    $`ffmpeg -y -loglevel error -f lavfi -i ${`aevalsrc=${expression}:d=${length}`} ${path.join(media, name)}`;
  await Promise.all([sound(HUM, 18, "deep-space-hum.mp3"), sound(CHIME, 2, "chime.mp3")]);
  return root;
};
