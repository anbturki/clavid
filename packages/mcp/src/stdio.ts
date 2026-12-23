import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { configFromEnv, createEngine, createFfmpegMedia } from "clavid-engine";
import { createExamples } from "./examples";
import { openFolder } from "./folder";
import { createLibrary } from "./library";
import { createRenders } from "./renders";
import { createServer } from "./server";
import { createTimelines } from "./timelines";
import { createVideoFiles } from "./video-files";

const printError = (line: string) => process.stderr.write(`${line}\n`);

/** Serves one folder of videos to an agent over stdin and stdout, until the agent disconnects. */
export const serveFolder = (root: string, allowRemoteMedia: boolean) => {
  const folder = openFolder(root);
  const config = configFromEnv();
  const engine = createEngine(config, { lockNetwork: !allowRemoteMedia });
  const media = createFfmpegMedia(config);
  const renders = createRenders(engine, folder);
  const timelines = createTimelines(folder);
  const library = createLibrary(folder);
  const files = createVideoFiles(folder, timelines);
  const examples = createExamples({ folder, files, media });
  const parts = { folder, timelines, library, examples, renders, engine, media, allowRemoteMedia };
  const handle = serveStdio(() => createServer(parts), {
    onerror: (error) => printError(error.message),
  });

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await renders.close();
    await engine.close();
    await handle.close();
    process.exit(0);
  };
  process.stdin.once("end", stop);
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};
