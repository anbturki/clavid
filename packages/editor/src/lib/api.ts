import type { ExportSettings } from "clavid-engine/constants";
import { parseSubtitles } from "clavid-engine/timeline";
import type { Timelines } from "clavid-mcp/workspace";
import type {
  Deleted,
  EditRequest,
  LibraryContents,
  MediaFile,
  Named,
  NewVideo,
  Refusal,
  RenderState,
  SavedLook,
  SavedScene,
  SavedStyle,
  SavedVideo,
  SaveScene,
  VideoFile,
} from "../../server/protocol";

export type { MediaFile, RenderState, SavedLook, SavedScene, SavedVideo, VideoFile };
export type VideoHistory = ReturnType<Timelines["history"]>;
export type Edit = EditRequest;
type Saved = { id: string };

/** A request the local server refused; `code` says why when the edit itself was the problem. */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: Refusal["code"];
  constructor(status: number, { message, code }: Refusal) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const send = async (path: string, init?: RequestInit): Promise<Response> => {
  const response = await fetch(path, init);
  if (response.ok) return response;
  const refusal: Refusal = await response.json().catch(() => ({ message: response.statusText }));
  throw new ApiError(response.status, refusal);
};

/** The local server's JSON is trusted as the shape `server/protocol.ts` describes. */
const read = async <T>(path: string, init?: RequestInit): Promise<T> =>
  (await send(path, init)).json();

const post = (value: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(value),
});

const REMOTE = /^(https?|data|blob):/;

const videoPath = (name: string) => `/videos/${encodeURIComponent(name)}`;
const scenePath = (id: string) => `/scenes/${encodeURIComponent(id)}`;
const lookPath = (id: string) => `/looks/${encodeURIComponent(id)}`;
const exportPath = (id: string) => `/exports/${encodeURIComponent(id)}`;

/** A picture, clip or sound a video names, from the folder unless it is already an address. */
const mediaUrl = (src: string) => (REMOTE.test(src) ? src : `/media/${encodeURIComponent(src)}`);

export const EVENTS_URL = "/events";

export const api = {
  mediaUrl,
  media: () => read<MediaFile[]>("/media"),
  captions: async (src: string) => parseSubtitles(await (await send(mediaUrl(src))).text()),
  upload: (file: File) =>
    read<MediaFile>(`/media/${encodeURIComponent(file.name)}`, { method: "PUT", body: file }),
  videos: () => read<VideoFile[]>("/videos"),
  create: (video: NewVideo) => read<Named>("/videos", post(video)),
  copy: (name: string) => read<Named>(`${videoPath(name)}/copy`, { method: "POST" }),
  rename: (from: string, name: string) => read<Named>(`${videoPath(from)}/rename`, post({ name })),
  remove: (name: string) => read<Deleted>(videoPath(name), { method: "DELETE" }),
  restore: (deleted: string) =>
    read<Named>(`/deleted/${encodeURIComponent(deleted)}/restore`, { method: "POST" }),
  library: () => read<LibraryContents>("/library"),
  saveScene: (scene: SaveScene) => read<Saved>("/scenes", post(scene)),
  removeScene: (id: string) => read<Deleted>(scenePath(id), { method: "DELETE" }),
  restoreScene: (id: string) => read<Saved>(`${scenePath(id)}/restore`, { method: "POST" }),
  saveLook: (look: SavedStyle) => read<Saved>("/looks", post(look)),
  removeLook: (id: string) => read<Deleted>(lookPath(id), { method: "DELETE" }),
  restoreLook: (id: string) => read<Saved>(`${lookPath(id)}/restore`, { method: "POST" }),
  video: (name: string) => read<SavedVideo>(videoPath(name)),
  history: (name: string) => read<VideoHistory>(`${videoPath(name)}/history`),
  edit: (name: string, edit: Edit) => send(`${videoPath(name)}/edits`, post(edit)),
  undo: (name: string, revision: number) => send(`${videoPath(name)}/undo`, post({ revision })),
  redo: (name: string, revision: number) => send(`${videoPath(name)}/redo`, post({ revision })),
  still: async (name: string, frame: number) =>
    (await send("/stills", post({ name, frame }))).blob(),
  startExport: (name: string, settings: ExportSettings) =>
    read<RenderState>("/exports", post({ name, settings })),
  export: (id: string) => read<RenderState>(exportPath(id)),
  cancelExport: (id: string) => read<RenderState>(exportPath(id), { method: "DELETE" }),
  exportFileUrl: (id: string) => `${exportPath(id)}/file`,
};
