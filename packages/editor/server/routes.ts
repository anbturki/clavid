import {
  EDIT_ERROR,
  EditError,
  type EditErrorCode,
  type MediaTools,
  type RenderService,
  sampleFile,
  TimelineError,
} from "clavid-engine";
import {
  assertMedia,
  deletedSchema,
  type Folder,
  type Library,
  listMedia,
  mediaFile,
  NameTaken,
  NotUsable,
  type Render,
  type Renders,
  saveMedia,
  type Timelines,
  UnusableMedia,
  type VideoFiles,
} from "clavid-mcp/workspace";
import { z } from "zod";
import type { Examples } from "./examples";
import { FILE_POLICY } from "./guard";
import type { LiveUpdates } from "./live";
import { blankVideo } from "./new-video";
import {
  editRequestSchema,
  type LibraryContents,
  NAME_TAKEN,
  newVideoSchema,
  type Refusal,
  type RenderState,
  renameSchema,
  renderRequestSchema,
  revisionSchema,
  saveLookSchema,
  saveSceneSchema,
  stillRequestSchema,
} from "./protocol";

export type RouteParts = {
  folder: Folder;
  timelines: Timelines;
  files: VideoFiles;
  examples: Examples;
  library: Library;
  renders: Renders;
  engine: Pick<RenderService, "still">;
  live: LiveUpdates;
  media: Pick<MediaTools, "probe">;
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
const UNUSABLE_FILE = 415;
const CONFLICT = 409;

const refusal = (status: number, body: Refusal) => Response.json(body, { status });

export const refusalFor = (error: unknown): Response => {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof EditError)
    return refusal(STATUS[error.code] ?? UNPROCESSABLE, { message, code: error.code });
  if (error instanceof NotUsable) return refusal(UNPROCESSABLE, { message });
  if (error instanceof TimelineError) return refusal(UNPROCESSABLE, { message });
  if (error instanceof NameTaken) return refusal(CONFLICT, { message, code: NAME_TAKEN });
  if (error instanceof UnusableMedia) return refusal(UNUSABLE_FILE, { message });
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

const contentsOf = (library: Library): LibraryContents => {
  const scenes = library.templates.list();
  const looks = library.styles.list();
  return {
    scenes: scenes.items,
    looks: [
      ...looks.items.map((look) => ({ ...look, builtIn: false })),
      ...library.builtInStyles.map(({ id, name, kind, data }) => ({
        id,
        name,
        kind,
        data: { ...data },
        builtIn: true,
      })),
    ],
    unreadable: [...scenes.unreadable, ...looks.unreadable],
  };
};

const nameOf = (params: Params) => params.name ?? "";

export const createRoutes = (parts: RouteParts): Route[] => {
  const { folder, files, examples, library, timelines, renders, engine, live, media } = parts;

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
    route("POST", "/videos", async (request) => {
      const wanted = newVideoSchema.parse(await request.json());
      if ("example" in wanted)
        return Response.json(await examples.copy(wanted.example, wanted.name));
      return Response.json(files.create(wanted.name, blankVideo(wanted.shape)));
    }),
    route("POST", "/videos/:name/copy", (_request, params) =>
      Response.json(files.copy(nameOf(params))),
    ),
    route("POST", "/videos/:name/rename", async (request, params) => {
      const { name } = renameSchema.parse(await request.json());
      return Response.json(files.rename(nameOf(params), name));
    }),
    route("DELETE", "/videos/:name", (_request, params) =>
      Response.json(files.remove(nameOf(params))),
    ),
    route("POST", "/deleted/:id/restore", (_request, params) =>
      Response.json(files.restore(deletedSchema.parse(params.id))),
    ),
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
    route("GET", "/library", () => Response.json(contentsOf(library))),
    route("POST", "/scenes", async (request) => {
      const { video, clipId, ...rest } = saveSceneSchema.parse(await request.json());
      const { timeline } = timelines.read(video);
      return Response.json(library.templates.fromScene(timeline, clipId, rest));
    }),
    route("DELETE", "/scenes/:id", (_request, params) =>
      Response.json(library.templates.remove(params.id ?? "")),
    ),
    route("POST", "/scenes/:id/restore", (_request, params) =>
      Response.json(library.templates.restore(deletedSchema.parse(params.id))),
    ),
    route("POST", "/looks", async (request) =>
      Response.json(library.styles.save(saveLookSchema.parse(await request.json()))),
    ),
    route("DELETE", "/looks/:id", (_request, params) =>
      Response.json(library.styles.remove(params.id ?? "")),
    ),
    route("POST", "/looks/:id/restore", (_request, params) =>
      Response.json(library.styles.restore(deletedSchema.parse(params.id))),
    ),
    route("GET", "/media", async () => Response.json((await listMedia(folder, media)).media)),
    route("PUT", "/media/:src", async (request, params) => {
      const name = decodeURIComponent(params.src ?? "");
      if (!request.body) throw new UnusableMedia(name);
      return Response.json(await saveMedia(folder, name, request.body, media));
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
