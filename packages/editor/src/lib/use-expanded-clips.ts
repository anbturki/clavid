import { useCallback, useState } from "react";
import { layoutStorage } from "./layout-storage";

const keyFor = (name: string) => `expanded-clips.${name}`;

const read = (name: string): ReadonlySet<string> => {
  try {
    const parsed: unknown = JSON.parse(layoutStorage.getItem(keyFor(name)) ?? "[]");
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === "string"));
  } catch {
    return new Set();
  }
};

/** Which composition clips of a video show their parts in the timeline (none at first); remembered per browser only as a convenience. */
export const useExpandedClips = (name: string) => {
  const [expanded, setExpanded] = useState(() => read(name));
  const toggle = useCallback(
    (clipId: string) =>
      setExpanded((current) => {
        const next = new Set(current);
        if (next.has(clipId)) next.delete(clipId);
        else next.add(clipId);
        layoutStorage.setItem(keyFor(name), JSON.stringify([...next]));
        return next;
      }),
    [name],
  );
  return { expanded, toggle };
};
