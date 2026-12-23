import { createReadStream, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type { MediaTools } from "clavid-engine";
import { z } from "zod";
import type { ExampleName } from "./example-list";
import { type Folder, nameSchema } from "./folder";
import { saveMedia } from "./media";
import type { VideoFiles } from "./video-files";

export const EXAMPLES_DIR = path.resolve(import.meta.dir, "../dist/examples");

const exampleSchema = z.looseObject({
  assets: z.record(z.string(), z.looseObject({ src: z.string() })).default({}),
});

type ExampleParts = {
  folder: Folder;
  files: VideoFiles;
  media: Pick<MediaTools, "probe">;
};

const sameContent = async (a: string, b: string) => {
  const [first, second] = [Bun.file(a), Bun.file(b)];
  if (first.size !== second.size) return false;
  return Buffer.from(await first.arrayBuffer()).equals(Buffer.from(await second.arrayBuffer()));
};

/** Copies an example into the folder as a new video, with its pictures; a picture already there is used again. */
export const createExamples = ({ folder, files, media }: ExampleParts) => {
  const videos = path.join(EXAMPLES_DIR, "videos");

  const bring = async (src: string) => {
    const from = path.join(videos, src);
    const there = path.join(folder.media, src);
    if (existsSync(there) && (await sameContent(from, there))) return src;
    return (await saveMedia(folder, src, createReadStream(from), media)).src;
  };

  return {
    copy: async (example: ExampleName, name: string) => {
      files.assertFree(nameSchema.parse(name));
      const video = exampleSchema.parse(
        await Bun.file(path.join(videos, `${example}.json`)).json(),
      );
      const shipped = new Set(readdirSync(videos));
      const assets: Record<string, unknown> = {};
      for (const [id, asset] of Object.entries(video.assets))
        assets[id] = shipped.has(asset.src) ? { ...asset, src: await bring(asset.src) } : asset;
      return files.create(name, { ...video, assets });
    },
  };
};
export type Examples = ReturnType<typeof createExamples>;
