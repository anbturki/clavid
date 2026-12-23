import {
  EDIT_OP_NAMES,
  type EditErrorCode,
  exportSettingsSchema,
  type Timeline,
} from "clavid-engine";
import { nameSchema, type Render } from "clavid-mcp/workspace";
import { z } from "zod";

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
export type VideoFile = { name: string; changedAt: string };
export type RenderState = Omit<Render, "file">;
export type Refusal = { message: string; code?: EditErrorCode };
