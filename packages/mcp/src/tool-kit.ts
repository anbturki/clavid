export const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
export const CHANGES = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
} as const;
export const REMOVES = {
  readOnlyHint: false,
  destructiveHint: true,
  openWorldHint: false,
} as const;

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
/** What a tool answers with. */
export type Result = {
  isError?: boolean;
  content: Content[];
  structuredContent?: Record<string, unknown>;
};
