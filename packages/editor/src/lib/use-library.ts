import { toast } from "@anbase/components/toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type SavedLook, type SavedScene } from "./api";
import { userMessage } from "./user-message";

export const libraryKey = ["library"];

/** The folder's saved scenes and looks, read again when the person comes back to the page. */
export const useLibrary = () => useQuery({ queryKey: libraryKey, queryFn: api.library });

/** Saves and deletes scenes and looks; a deleted one can be brought back. */
export const useLibraryChanges = () => {
  const client = useQueryClient();
  const onSettled = () => client.invalidateQueries({ queryKey: libraryKey });
  const onError = (error: unknown) => void toast.error(userMessage(error));

  const saveScene = useMutation({ mutationFn: api.saveScene, onSettled });
  const saveLook = useMutation({ mutationFn: api.saveLook, onSettled });
  const restoreScene = useMutation({ mutationFn: api.restoreScene, onSettled, onError });
  const restoreLook = useMutation({ mutationFn: api.restoreLook, onSettled, onError });
  const removeScene = useMutation({
    mutationFn: (scene: SavedScene) => api.removeScene(scene.id),
    onSettled,
    onError,
    onSuccess: ({ deleted }, { name }) =>
      toast(`Deleted ${name}`, {
        action: { label: "Undo", onClick: () => restoreScene.mutate(deleted) },
      }),
  });
  const removeLook = useMutation({
    mutationFn: (look: SavedLook) => api.removeLook(look.id),
    onSettled,
    onError,
    onSuccess: ({ deleted }, { name }) =>
      toast(`Deleted ${name}`, {
        action: { label: "Undo", onClick: () => restoreLook.mutate(deleted) },
      }),
  });
  return { saveScene, saveLook, removeScene: removeScene.mutate, removeLook: removeLook.mutate };
};
