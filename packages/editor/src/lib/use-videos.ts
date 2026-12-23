import { toast } from "@anbase/components/toast";
import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { CHANGED_EVENT, LIBRARY_EVENT } from "../../server/events";
import { api, type Edit, EVENTS_URL } from "./api";
import { libraryKey } from "./use-library";
import { userMessage } from "./user-message";

const VIDEOS = "videos";
const listKey = [VIDEOS, "list"];
const videoKey = (name: string) => [VIDEOS, "one", name];
const historyKey = (name: string) => [VIDEOS, "history", name];

export const useVideos = () => useQuery({ queryKey: listKey, queryFn: api.videos });

export const useVideo = (name: string) =>
  useQuery({ queryKey: videoKey(name), queryFn: () => api.video(name) });

export const useHistory = (name: string) =>
  useQuery({
    queryKey: historyKey(name),
    queryFn: () => api.history(name),
    placeholderData: keepPreviousData,
  });

const reload = (client: QueryClient, name: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: videoKey(name) }),
    client.invalidateQueries({ queryKey: historyKey(name) }),
  ]);

export const useReloadList = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: listKey });
};

const changedVideo = (data: string): string | undefined => {
  const parsed: unknown = JSON.parse(data);
  if (typeof parsed !== "object" || parsed === null || !("name" in parsed)) return undefined;
  return typeof parsed.name === "string" ? parsed.name : undefined;
};

/** Shows a change as soon as it is saved, whether this page, an agent or another app made it. */
export const useLiveVideos = () => {
  const client = useQueryClient();
  useEffect(() => {
    const events = new EventSource(EVENTS_URL);
    const reloadLibrary = () => void client.invalidateQueries({ queryKey: libraryKey });
    events.addEventListener("open", () => {
      void client.invalidateQueries({ queryKey: [VIDEOS] });
      reloadLibrary();
    });
    events.addEventListener(LIBRARY_EVENT, reloadLibrary);
    events.addEventListener(CHANGED_EVENT, (event: MessageEvent<string>) => {
      const name = changedVideo(event.data);
      if (name === undefined) return;
      void reload(client, name);
      void client.invalidateQueries({ queryKey: listKey });
    });
    return () => events.close();
  }, [client]);
};

const nothing = () => undefined;

/** Changes one video, one after another; a refusal is shown and leaves the video as it was. */
export const useVideoEdits = (name: string) => {
  const client = useQueryClient();
  const options = {
    scope: { id: `edit-${name}` },
    onError: (error: unknown) => toast.error(userMessage(error)),
    onSettled: () => reload(client, name),
  };
  const edit = useMutation({ ...options, mutationFn: (change: Edit) => api.edit(name, change) });
  const undo = useMutation({
    ...options,
    mutationFn: (revision: number) => api.undo(name, revision),
  });
  const redo = useMutation({
    ...options,
    mutationFn: (revision: number) => api.redo(name, revision),
  });
  return {
    /** Settles once the page shows the result, saved or refused. */
    edit: (change: Edit) => edit.mutateAsync(change).then(nothing, nothing),
    undo: undo.mutate,
    redo: redo.mutate,
    busy: edit.isPending || undo.isPending || redo.isPending,
  };
};
export type VideoEdits = ReturnType<typeof useVideoEdits>;
export type EditVideo = VideoEdits["edit"];
/** The longest history label the server takes. */
export const MAX_LABEL = 160;
