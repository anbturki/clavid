import {
  getUiCapability,
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/server";
import {
  CLIP_KIND,
  FONT_ORIGINS,
  sampleFile,
  type Timeline,
  withSubtitleCues,
} from "clavid-engine";
import { z } from "zod";
import { type Folder, nameSchema } from "../folder";
import { mediaFile } from "../media";
import type { Timelines } from "../timelines";
import { READ_ONLY, type Result } from "../tool-kit";
import { playerPage } from "./page";
import {
  PIECE_BYTES,
  PLAYER_TOOLS,
  PLAYER_URI,
  type PlayerFile,
  type Shown,
  type VideoAnswer,
} from "./protocol";

/** Files travel through the chat in pieces, so a bigger one would keep the person waiting. */
const MAX_FILE_BYTES = 24_000_000;
const PLAYABLE = /^(image|video|audio)\//;
const PLAYER_ONLY = { ui: { visibility: ["app" as const] } };

const name = nameSchema.describe("The video's name");
const offset = z.number().int().min(0).default(0).describe("Bytes already read");

const reply = (text: string, structuredContent: Record<string, unknown>): Result => ({
  content: [{ type: "text", text }],
  structuredContent,
});

const pieceOf = async (blob: Blob, from: number) => {
  const bytes = await blob.slice(from, from + PIECE_BYTES).arrayBuffer();
  return { data: Buffer.from(bytes).toString("base64"), total: blob.size };
};

type Parts = { folder: Folder; timelines: Timelines };

/** Plays a video inside the chat, in apps that show MCP Apps. Everything the player needs comes through its two own tools, so nothing is served on the network. */
export const registerChatPlayer = (server: McpServer, { folder, timelines }: Parts) => {
  const fileOf = (timeline: Timeline, id: string) => {
    const src = timeline.assets[id]?.src;
    if (src === undefined) return undefined;
    const file = sampleFile(src) ?? mediaFile(folder, src);
    return file === undefined ? undefined : { src, content: Bun.file(file) };
  };

  const filesOf = (timeline: Timeline): PlayerFile[] =>
    Object.keys(timeline.assets).flatMap((id) => {
      const file = fileOf(timeline, id);
      if (!file || !PLAYABLE.test(file.content.type)) return [];
      const { size, type } = file.content;
      return [{ id, name: file.src, type, bytes: size, tooBig: size > MAX_FILE_BYTES }];
    });

  /** Caption files are read here, not by the page: one on the web or outside the media folder is left out. */
  const withOwnCaptions = (timeline: Timeline): Timeline => {
    const tracks = timeline.tracks.map((track) => ({
      ...track,
      clips: track.clips.filter(
        (clip) =>
          clip.kind !== CLIP_KIND.subtitle ||
          clip.cues !== undefined ||
          !clip.asset ||
          fileOf(timeline, clip.asset) !== undefined,
      ),
    }));
    return { ...timeline, tracks };
  };

  registerAppResource(
    server,
    "Video player",
    PLAYER_URI,
    { description: "Plays a saved video inside the chat and follows its edits." },
    async () => ({
      contents: [
        {
          uri: PLAYER_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: await playerPage(),
          _meta: { ui: { csp: { resourceDomains: FONT_ORIGINS }, prefersBorder: false } },
        },
      ],
    }),
  );

  registerAppTool(
    server,
    PLAYER_TOOLS.show,
    {
      title: "Show a video in the chat",
      description:
        "Plays a saved video inside the chat. The player follows every later change by itself, so call this once per video, after saving it.",
      inputSchema: z.object({
        name,
        frame: z.number().int().min(0).optional().describe("Frame to start at, default 0"),
      }),
      annotations: READ_ONLY,
      _meta: { ui: { resourceUri: PLAYER_URI } },
    },
    async (input) => {
      const { timeline } = timelines.read(input.name);
      if (!getUiCapability(server.server.getClientCapabilities()))
        return reply(
          `This app cannot play videos in the chat. The person can watch "${input.name}" in the editor by running bunx clavid; use render_frame to look at it yourself.`,
          { shown: false, reason: "this app cannot play videos in the chat; use render_frame" },
        );
      const { width, height } = timeline;
      const shown: Shown = { name: input.name, frame: input.frame, width, height };
      return reply(`"${input.name}" is playing in the chat and follows every change.`, shown);
    },
  );

  registerAppTool(
    server,
    PLAYER_TOOLS.video,
    {
      title: "Read a video for the player",
      description: "Used by the player in the chat.",
      inputSchema: z.object({
        name,
        revision: z.number().int().optional().describe("The revision the player shows"),
        offset,
      }),
      annotations: READ_ONLY,
      _meta: PLAYER_ONLY,
    },
    async (input) => {
      const { timeline, revision } = timelines.read(input.name);
      const text = `Revision ${revision}`;
      if (input.revision === revision) return reply(text, { revision } satisfies VideoAnswer);
      const ready = await withSubtitleCues(withOwnCaptions(timeline), folder.media);
      const piece = await pieceOf(new Blob([JSON.stringify(ready)]), input.offset);
      const files = input.offset === 0 ? filesOf(timeline) : undefined;
      return reply(text, { revision, files, piece } satisfies VideoAnswer);
    },
  );

  registerAppTool(
    server,
    PLAYER_TOOLS.media,
    {
      title: "Read a video's file for the player",
      description: "Used by the player in the chat.",
      inputSchema: z.object({ name, asset: z.string(), offset }),
      annotations: READ_ONLY,
      _meta: PLAYER_ONLY,
    },
    async (input) => {
      const { timeline } = timelines.read(input.name);
      const file = fileOf(timeline, input.asset);
      if (!file || file.content.size > MAX_FILE_BYTES)
        throw new Error(`"${input.asset}" is not a file the player can load`);
      return reply(file.src, await pieceOf(file.content, input.offset));
    },
  );
};
