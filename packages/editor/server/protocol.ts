import {
  EDIT_OP_NAMES,
  type EditErrorCode,
  exportSettingsSchema,
  type Timeline,
} from "clavid-engine";
import { EXAMPLE_NAMES } from "clavid-mcp/examples";
import {
  type MediaFile,
  nameSchema,
  type Render,
  type SavedStyle,
  type SavedTemplate,
  savedStyleSchema,
  savedTemplateSchema,
} from "clavid-mcp/workspace";
import { z } from "zod";
import { NAME_TAKEN, VIDEO_SHAPES, type VideoShape } from "./new-video";

const MAX_OPS = 200;
const MAX_LABEL = 160;

export const editRequestSchema = z.strictObject({
  ops: z
    .array(z.strictObject({ op: z.enum(EDIT_OP_NAMES), input: z.unknown() }))
    .min(1)
    .max(MAX_OPS),
  label: z.string().min(1).max(MAX_LABEL),
});
export type EditRequest = z.infer<typeof editRequestSchema>;

export const newVideoSchema = z.union([
  z.strictObject({ name: nameSchema, shape: z.enum(VIDEO_SHAPES) }),
  z.strictObject({ name: nameSchema, example: z.enum(EXAMPLE_NAMES) }),
]);
export type NewVideo = z.infer<typeof newVideoSchema>;
export const renameSchema = z.strictObject({ name: nameSchema });

export const saveSceneSchema = z.strictObject({
  video: nameSchema,
  clipId: z.string().min(1),
  ...savedTemplateSchema.pick({ name: true, slots: true }).shape,
});
export type SaveScene = z.input<typeof saveSceneSchema>;
export const saveLookSchema = savedStyleSchema;

export type SavedScene = { id: string } & SavedTemplate;
export type SavedLook = { id: string; builtIn: boolean } & Pick<
  SavedStyle,
  "name" | "kind" | "data"
>;
export type LibraryContents = {
  scenes: SavedScene[];
  looks: SavedLook[];
  /** Files in the library's folders that cannot be used. */
  unreadable: { id: string; problem: string }[];
};

export const revisionSchema = z.strictObject({ revision: z.number().int() });
export const stillRequestSchema = z.strictObject({
  name: nameSchema,
  frame: z.number().int().min(0),
});
export const renderRequestSchema = z.strictObject({
  name: nameSchema,
  settings: exportSettingsSchema,
});

export type SavedVideo = { timeline: Timeline; revision: number };
export type { MediaFile, SavedStyle };
export type VideoFile = { name: string; changedAt: string };
export type RenderState = Omit<Render, "file">;
export type Refusal = { message: string; code?: EditErrorCode | typeof NAME_TAKEN };
export type Named = { name: string };
export type Deleted = { deleted: string };
export { NAME_TAKEN, type VideoShape };
