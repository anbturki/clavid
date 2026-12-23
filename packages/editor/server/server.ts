import { existsSync } from "node:fs";
import path from "node:path";
import { ACTOR_KIND, createEngine } from "clavid-engine";
import { createRenders, createTimelines, openFolder } from "clavid-mcp/workspace";
import { pagePolicy, refused } from "./guard";
import { createLiveUpdates } from "./live";
import { createRoutes, refusalFor } from "./routes";

const HOST = "127.0.0.1";
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const PAGES: Readonly<Record<string, string>> = { "/": "index.html", "/preview": "preview.html" };
const EVENTS = "/events";

export const APP_DIR = path.resolve(import.meta.dir, "../dist");

export type EditorOptions = {
  root: string;
  port: number;
  allowRemote: boolean;
  binaries: { ffmpeg?: string; ffprobe?: string; chromium?: string };
};

const appFile = (pathname: string) => {
  const found = path.join(APP_DIR, PAGES[pathname] ?? pathname);
  return found.startsWith(APP_DIR + path.sep) && existsSync(found) ? found : undefined;
};

/** The editor for one folder of videos, on this computer only. */
export const startEditor = ({ root, port, allowRemote, binaries }: EditorOptions) => {
  const folder = openFolder(root);
  const engine = createEngine(binaries, { lockNetwork: !allowRemote });
  const renders = createRenders(engine, folder);
  const timelines = createTimelines(folder, ACTOR_KIND.user);
  const live = createLiveUpdates(folder.timelines);
  const routes = createRoutes({ folder, timelines, renders, engine, live, allowRemote });
  const policy = pagePolicy(allowRemote);

  const listen = () =>
    Bun.serve({
      hostname: HOST,
      port,
      maxRequestBodySize: MAX_BODY_BYTES,
      development: false,
      // Bun shares the port between copies when development is off, unless told not to.
      reusePort: false,
      fetch: async (request, self) => {
        const no = refused(request, self.port ?? port);
        if (no) return no;
        const { pathname } = new URL(request.url);
        if (pathname === EVENTS || request.method === "POST") self.timeout(request, 0);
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
