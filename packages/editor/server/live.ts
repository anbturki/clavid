import { type FSWatcher, watch } from "node:fs";
import path from "node:path";
import { nameSchema } from "clavid-mcp/workspace";
import { CHANGED_EVENT } from "./events";

const EXTENSION = ".json";
const OPENED = ": open\n\n";

const videoOf = (file: string | null) => {
  if (!file?.endsWith(EXTENSION)) return undefined;
  const name = nameSchema.safeParse(path.basename(file, EXTENSION));
  return name.success ? name.data : undefined;
};

/** Tells open pages which video changed on disk, whoever changed it: this editor, an agent or another app. */
export const createLiveUpdates = (timelines: string) => {
  const pages = new Set<ReadableStreamDefaultController<Uint8Array>>();
  const encoder = new TextEncoder();
  const watcher: FSWatcher = watch(timelines, (_event, file) => {
    const name = videoOf(file);
    if (name === undefined) return;
    const message = encoder.encode(
      `event: ${CHANGED_EVENT}\ndata: ${JSON.stringify({ name })}\n\n`,
    );
    for (const page of pages) page.enqueue(message);
  });
  // Without a listener a watcher problem would stop the whole editor; pages still show changes when reloaded.
  watcher.on("error", () => watcher.close());
  return {
    open: () => {
      let page: ReadableStreamDefaultController<Uint8Array>;
      const stream = new ReadableStream<Uint8Array>({
        start: (controller) => {
          page = controller;
          pages.add(page);
          page.enqueue(encoder.encode(OPENED));
        },
        cancel: () => {
          pages.delete(page);
        },
      });
      return new Response(stream, {
        headers: { "content-type": "text/event-stream", "cache-control": "no-store" },
      });
    },
    close: () => watcher.close(),
  };
};
export type LiveUpdates = ReturnType<typeof createLiveUpdates>;
