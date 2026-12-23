import type { App } from "@modelcontextprotocol/ext-apps";
import type { Timeline } from "clavid-engine/timeline";
import {
  PIECE_BYTES,
  PLAYER_TOOLS,
  type PlayerFile,
  pieceSchema,
  videoAnswerSchema,
} from "../protocol";

const FILES_AT_ONCE = 4;
const RESTARTS = 5;

export type LoadedVideo = { revision: number; timeline: Timeline; files: PlayerFile[] };

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** Only shape-checks what the player reads; the server checked the video before sending it. */
const isTimeline = (value: unknown): value is Timeline =>
  typeof value === "object" && value !== null && "tracks" in value && "assets" in value;

/** Reads a video and its files through the chat, piece by piece: the page has no other way to reach them. */
export const createSource = (app: App, name: string) => {
  /** By file name and size, so an edit loads only what is new. */
  const loaded = new Map<string, string>();
  const keyOf = (file: PlayerFile) => `${file.name}:${file.bytes}`;

  const ask = async (tool: string, args: Record<string, unknown>) => {
    const result = await app.callServerTool({ name: tool, arguments: { name, ...args } });
    if (result.isError) throw new Error(`${tool} failed`);
    return result.structuredContent;
  };
  const askVideo = async (args: { revision?: number; offset?: number }) =>
    videoAnswerSchema.parse(await ask(PLAYER_TOOLS.video, args));

  const readVideo = async (
    shown: number | undefined,
    tries: number,
  ): Promise<LoadedVideo | undefined> => {
    const first = await askVideo({ revision: shown });
    if (!first.piece) return undefined;
    const parts = [bytesOf(first.piece.data)];
    for (let offset = PIECE_BYTES; offset < first.piece.total; offset += PIECE_BYTES) {
      const next = await askVideo({ offset });
      if (next.revision !== first.revision || !next.piece) {
        if (tries === 0) throw new Error("the video keeps changing");
        return readVideo(shown, tries - 1);
      }
      parts.push(bytesOf(next.piece.data));
    }
    const timeline: unknown = JSON.parse(await new Blob(parts).text());
    if (!isTimeline(timeline)) throw new Error("not a video");
    return { revision: first.revision, timeline, files: first.files ?? [] };
  };

  const readFile = async (file: PlayerFile, onBytes: (count: number) => void) => {
    const pieces: string[] = [];
    for (let offset = 0; offset < file.bytes; offset += PIECE_BYTES) {
      const piece = pieceSchema.parse(await ask(PLAYER_TOOLS.media, { asset: file.id, offset }));
      if (piece.total !== file.bytes) throw new Error(`${file.name} changed while loading`);
      pieces.push(piece.data);
      onBytes(Math.min(PIECE_BYTES, file.bytes - offset));
    }
    return `data:${file.type};base64,${pieces.join("")}`;
  };

  return {
    /** The video when it is newer than `shown`, else nothing. */
    video: (shown?: number) => readVideo(shown, RESTARTS),
    /** Each file as an address the page can use, by asset id. Files that are too big are left out. */
    files: async (files: readonly PlayerFile[], onPercent: (percent: number) => void) => {
      const wanted = files.filter((file) => !file.tooBig);
      const missing = new Map(
        wanted.filter((file) => !loaded.has(keyOf(file))).map((file) => [keyOf(file), file]),
      );
      const total = [...missing.values()].reduce((sum, file) => sum + file.bytes, 0);
      let done = 0;
      const queue = [...missing.values()];
      const work = async () => {
        for (let file = queue.shift(); file; file = queue.shift()) {
          const address = await readFile(file, (count) => {
            done += count;
            onPercent(Math.round((done / total) * 100));
          });
          loaded.set(keyOf(file), address);
        }
      };
      await Promise.all(Array.from({ length: FILES_AT_ONCE }, work));
      return Object.fromEntries(wanted.map((file) => [file.id, loaded.get(keyOf(file)) ?? ""]));
    },
  };
};
