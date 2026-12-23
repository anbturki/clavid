import { existsSync } from "node:fs";
import path from "node:path";
import { ACTOR_KIND, createEngine, createFfmpegMedia } from "clavid-engine";
import {
  createExamples,
  createLibrary,
  createRenders,
  createTimelines,
  createVideoFiles,
  EXAMPLES_DIR,
  openFolder,
} from "clavid-mcp/workspace";
import { pagePolicy, refused } from "./guard";
import { createLiveUpdates } from "./live";
import { EXAMPLES_PATH } from "./new-video";
import { createRoutes, refusalFor } from "./routes";

const HOST = "127.0.0.1";
const MAX_JSON_BYTES = 8 * 1024 * 1024;
/** Media files are written to disk as they arrive, so a long recording is fine. */
const MAX_FILE_BYTES = 32 * 1024 ** 3;
const TOO_LARGE = 413;
const PAGES: Readonly<Record<string, string>> = { "/": "index.html", "/preview": "preview.html" };
/** Answers that can take longer than the server's usual limit of a few seconds. */
const SLOW: readonly string[] = ["/events", "/media"];

const tooLarge = (request: Request) =>
  request.method === "POST" && Number(request.headers.get("content-length")) > MAX_JSON_BYTES;

export const APP_DIR = path.resolve(import.meta.dir, "../dist");

export type EditorOptions = {
  root: string;
  port: number;
  allowRemote: boolean;
  binaries: { ffmpeg?: string; ffprobe?: string; chromium?: string };
};

const fileIn = (dir: string, name: string) => {
  const found = path.join(dir, name);
  return found.startsWith(dir + path.sep) && existsSync(found) ? found : undefined;
};

const appFile = (pathname: string) => {
  if (pathname.startsWith(`${EXAMPLES_PATH}/`))
    return fileIn(EXAMPLES_DIR, pathname.slice(EXAMPLES_PATH.length));
  return fileIn(APP_DIR, PAGES[pathname] ?? pathname);
};

/** The editor for one folder of videos, on this computer only. */
export const startEditor = ({ root, port, allowRemote, binaries }: EditorOptions) => {
  const folder = openFolder(root);
  const engine = createEngine(binaries, { lockNetwork: !allowRemote });
  const renders = createRenders(engine, folder);
  const timelines = createTimelines(folder, ACTOR_KIND.user);
  const files = createVideoFiles(folder, timelines);
  const library = createLibrary(folder);
  const live = createLiveUpdates(folder);
  const media = createFfmpegMedia(binaries);
  const examples = createExamples({ folder, files, media });
  const routes = createRoutes({
    folder,
    files,
    examples,
    library,
    timelines,
    renders,
    engine,
    live,
    media,
    allowRemote,
  });
  const policy = pagePolicy(allowRemote);

  const listen = () =>
    Bun.serve({
      hostname: HOST,
      port,
      maxRequestBodySize: MAX_FILE_BYTES,
      development: false,
      // Bun shares the port between copies when development is off, unless told not to.
      reusePort: false,
      fetch: async (request, self) => {
        const no = refused(request, self.port ?? port);
        if (no) return no;
        if (tooLarge(request)) return new Response("too large", { status: TOO_LARGE });
        const { pathname } = new URL(request.url);
        if (request.method !== "GET" || SLOW.includes(pathname)) self.timeout(request, 0);
        for (const { method, pattern, handle } of routes) {
          const match = method === request.method ? pattern.exec(request.url) : null;
          if (!match) continue;
          try {
            return await handle(request, match.pathname.groups);
          } catch (error) {
            return refusalFor(error);
          }
        }
        const asset = request.method === "GET" ? appFile(pathname) : undefined;
        if (!asset) return new Response("not found", { status: 404 });
        return new Response(Bun.file(asset), {
          headers: { "content-security-policy": policy, "x-content-type-options": "nosniff" },
        });
      },
    });

  const listenOrStop = () => {
    try {
      return listen();
    } catch (error) {
      live.close();
      throw error;
    }
  };
  const server = listenOrStop();

  return {
    url: `http://${HOST}:${server.port}/`,
    close: async () => {
      live.close();
      await server.stop(true);
      await renders.close();
      await engine.close();
    },
  };
};
