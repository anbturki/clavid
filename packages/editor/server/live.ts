import { type FSWatcher, watch } from "node:fs";
import path from "node:path";
import { type Folder, nameSchema } from "clavid-mcp/workspace";
import { CHANGED_EVENT, LIBRARY_EVENT } from "./events";

const EXTENSION = ".json";
const OPENED = ": open\n\n";

const videoOf = (file: string | null) => {
  if (!file?.endsWith(EXTENSION)) return undefined;
  const name = nameSchema.safeParse(path.basename(file, EXTENSION));
  return name.success ? name.data : undefined;
};

/** Tells open pages which video, or that the library, changed on disk, whoever changed it: this editor, an agent or another app. */
export const createLiveUpdates = (folder: Folder) => {
  const pages = new Set<ReadableStreamDefaultController<Uint8Array>>();
  const encoder = new TextEncoder();
  const tell = (event: string, data: object) => {
    const message = encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    for (const page of pages) page.enqueue(message);
  };
  const watchers: FSWatcher[] = [
    watch(folder.timelines, (_event, file) => {
      const name = videoOf(file);
      if (name !== undefined) tell(CHANGED_EVENT, { name });
    }),
    ...[folder.templates, folder.styles].map((dir) =>
      watch(dir, (_event, file) => {
        if (file?.endsWith(EXTENSION)) tell(LIBRARY_EVENT, {});
      }),
    ),
  ];
  // Without a listener a watcher problem would stop the whole editor; pages still show changes when reloaded.
  for (const watcher of watchers) watcher.on("error", () => watcher.close());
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
    close: () => {
      for (const watcher of watchers) watcher.close();
    },
  };
};
export type LiveUpdates = ReturnType<typeof createLiveUpdates>;
