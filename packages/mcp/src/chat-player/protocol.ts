import { z } from "zod";

export const PLAYER_URI = "ui://clavid/player.html";

export const PLAYER_TOOLS = {
  show: "show_video",
  video: "player_video",
  media: "player_media",
} as const;

/** Chat apps cut or refuse an answer of more than about 150,000 characters; this many bytes stay under it as base64. */
export const PIECE_BYTES = 90_000;

/** Part of a file or of a video's JSON, as base64. `total` is the whole size in bytes. */
export const pieceSchema = z.object({ data: z.string(), total: z.number() });

export const playerFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  bytes: z.number(),
  tooBig: z.boolean(),
});
export type PlayerFile = z.infer<typeof playerFileSchema>;

export const shownSchema = z.object({
  name: z.string(),
  frame: z.number().optional(),
  width: z.number(),
  height: z.number(),
});
export type Shown = z.infer<typeof shownSchema>;

/** Without a `piece` the video is still at the revision the player already has. */
export const videoAnswerSchema = z.object({
  revision: z.number(),
  files: z.array(playerFileSchema).optional(),
  piece: pieceSchema.optional(),
});
export type VideoAnswer = z.infer<typeof videoAnswerSchema>;
