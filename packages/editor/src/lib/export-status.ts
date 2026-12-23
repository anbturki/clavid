import type { RenderStatus } from "clavid-mcp/workspace";

export const EXPORT_STATUS = {
  queued: "queued",
  running: "running",
  done: "done",
  failed: "failed",
  cancelled: "cancelled",
} as const satisfies { readonly [K in RenderStatus]: K };
