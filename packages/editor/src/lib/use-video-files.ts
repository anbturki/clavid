import { toast } from "@anbase/components/toast";
import { useMutation } from "@tanstack/react-query";
import type { VideoShape } from "../../server/new-video";
import { api } from "./api";
import { projectTitle } from "./glossary";
import { useReloadList } from "./use-videos";
import { userMessage } from "./user-message";

const LONGEST = 80;

/** What a person typed as a file name: "My first video" becomes "my-first-video"; empty when no letter or digit is left. */
export const videoName = (typed: string) =>
  typed
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, LONGEST)
    .replace(/-+$/, "");

/** Creates, copies, renames and deletes videos in the folder. */
export const useVideoFiles = () => {
  const onSettled = useReloadList();
  const onError = (error: unknown) => void toast.error(userMessage(error));

  const create = useMutation({
    mutationFn: ({ name, shape }: { name: string; shape: VideoShape }) => api.create(name, shape),
    onSettled,
  });
  const rename = useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => api.rename(from, to),
    onSettled,
  });
  const copy = useMutation({ mutationFn: api.copy, onSettled, onError });
  const restore = useMutation({ mutationFn: api.restore, onSettled, onError });
  const remove = useMutation({
    mutationFn: api.remove,
    onSettled,
    onError,
    onSuccess: ({ deleted }, name) =>
      toast(`Deleted ${projectTitle(name)}`, {
        action: { label: "Undo", onClick: () => restore.mutate(deleted) },
      }),
  });
  return { create, rename, copy: copy.mutate, remove: remove.mutate };
};
