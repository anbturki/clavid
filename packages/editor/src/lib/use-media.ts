import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

export const mediaKey = ["media"];

/** Every file in the folder's media/, looked up again when the person comes back to the page. */
export const useMedia = () => useQuery({ queryKey: mediaKey, queryFn: api.media });

export const useReloadMedia = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: mediaKey });
};
