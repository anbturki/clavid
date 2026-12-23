import {
  EDIT_ERROR,
  EditError,
  type EditErrorCode,
  type RenderService,
  sampleFile,
  TimelineError,
} from "clavid-engine";
import {
  assertMedia,
  type Folder,
  mediaFile,
  type Render,
  type Renders,
  type Timelines,
} from "clavid-mcp/workspace";
import { z } from "zod";
import { FILE_POLICY } from "./guard";
import type { LiveUpdates } from "./live";
import {
  editRequestSchema,
  type Refusal,
  type RenderState,
  renderRequestSchema,
  revisionSchema,
  stillRequestSchema,
} from "./protocol";

export type RouteParts = {
  folder: Folder;
  timelines: Timelines;
  renders: Renders;
  engine: Pick<RenderService, "still">;
  live: LiveUpdates;
  allowRemote: boolean;
};

type Params = Readonly<Record<string, string | undefined>>;
type Handler = (request: Request, params: Params) => Response | Promise<Response>;
export type Route = { method: string; pattern: URLPattern; handle: Handler };

const STATUS: Partial<Record<EditErrorCode, number>> = {
  [EDIT_ERROR.not_found]: 404,
  [EDIT_ERROR.stale_revision]: 409,
  [EDIT_ERROR.nothing_to_undo]: 409,
};
const UNPROCESSABLE = 422;

const refusal = (status: number, body: Refusal) => Response.json(body, { status });

export const refusalFor = (error: unknown): Response => {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof EditError)
    return refusal(STATUS[error.code] ?? UNPROCESSABLE, { message, code: error.code });
  if (error instanceof TimelineError) return refusal(UNPROCESSABLE, { message });
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return refusal(400, { message: "the request is not in the expected form" });
  return refusal(500, { message });
};

const notFound = () => refusal(404, { message: "not found" });

const file = (found: string | undefined) => {
  if (!found) return notFound();
  return new Response(Bun.file(found), {
    headers: {
      "content-security-policy": FILE_POLICY,
      "x-content-type-options": "nosniff",
      "cache-control": "no-cache",
    },
  });
};

/** What a page may know about an export: never where it is on disk. */
const shown = ({ file: _file, ...state }: Render): RenderState => state;

const route = (method: string, pathname: string, handle: Handler): Route => ({
  method,
  pattern: new URLPattern({ pathname }),
  handle,
});

const nameOf = (params: Params) => params.name ?? "";

export const createRoutes = (parts: RouteParts): Route[] => {
  const { folder, timelines, renders, engine, live } = parts;

  const readyToRender = (name: string) => {
    const { timeline } = timelines.read(name);
    assertMedia(folder, timeline, parts.allowRemote);
    return timeline;
  };

  const renderOr404 = (id: string | undefined, use: (id: string) => Response) => {
    try {
      renders.get(id ?? "");
    } catch {
      return notFound();
    }
    return use(id ?? "");
  };

  return [
    route("GET", "/events", () => live.open()),
    route("GET", "/videos", () => Response.json(timelines.list())),
    route("GET", "/videos/:name", (_request, params) =>
      Response.json(timelines.read(nameOf(params))),
    ),
    route("GET", "/videos/:name/history", (_request, params) =>
      Response.json(timelines.history(nameOf(params))),
    ),
    route("POST", "/videos/:name/edits", async (request, params) => {
      const { ops, label } = editRequestSchema.parse(await request.json());
      const { revision } = timelines.edit(nameOf(params), ops, label);
      return Response.json({ revision });
    }),
    route("POST", "/videos/:name/undo", async (request, params) => {
      const expected = revisionSchema.parse(await request.json());
      const { revision, label } = timelines.undo(nameOf(params), expected.revision);
      return Response.json({ revision, label });
    }),
    route("POST", "/videos/:name/redo", async (request, params) => {
      const expected = revisionSchema.parse(await request.json());
      const { revision, label } = timelines.redo(nameOf(params), expected.revision);
      return Response.json({ revision, label });
    }),
    route("GET", "/media/:src", (_request, params) => {
      const src = decodeURIComponent(params.src ?? "");
      return file(sampleFile(src) ?? mediaFile(folder, src));
    }),
    route("POST", "/stills", async (request) => {
      const { name, frame } = stillRequestSchema.parse(await request.json());
      const picture = await engine.still(readyToRender(name), {
        assetRoot: folder.media,
        frame,
        format: "jpeg",
      });
      return new Response(new Uint8Array(picture), { headers: { "content-type": "image/jpeg" } });
    }),
    route("POST", "/exports", async (request) => {
      const { name, settings } = renderRequestSchema.parse(await request.json());
      return Response.json(shown(renders.start({ name, timeline: readyToRender(name), settings })));
    }),
    route("GET", "/exports/:id", (_request, params) =>
      renderOr404(params.id, (id) => Response.json(shown(renders.get(id)))),
    ),
    route("DELETE", "/exports/:id", (_request, params) =>
      renderOr404(params.id, (id) => Response.json(shown(renders.cancel(id)))),
    ),
    route("GET", "/exports/:id/file", (_request, params) =>
      renderOr404(params.id, (id) => file(renders.get(id).file)),
    ),
  ];
};
