import { useQueries } from "@tanstack/react-query";
import { CLIP_KIND, type Clip, type Timeline } from "clavid-engine/timeline";
import { useMemo } from "react";
import { api } from "./api";
import { mediaKey } from "./use-media";

/** The caption file a clip gets its words from; undefined when it holds the words itself. */
const captionFile = (timeline: Timeline, clip: Clip) => {
  if (clip.kind !== CLIP_KIND.subtitle || clip.cues || !clip.asset) return undefined;
  return timeline.assets[clip.asset]?.src;
};

const captionFiles = (timeline: Timeline) => {
  const files = timeline.tracks
    .flatMap((track) => track.clips)
    .map((clip) => captionFile(timeline, clip));
  return [...new Set(files)].filter((src) => src !== undefined);
};

/** The video with the words of its caption files in it, for the preview only: the preview cannot read the files itself. */
export const useCaptioned = (timeline: Timeline | undefined) => {
  const files = useMemo(() => (timeline ? captionFiles(timeline) : []), [timeline]);
  const words = useQueries({
    queries: files.map((src) => ({
      queryKey: [...mediaKey, "captions", src],
      queryFn: () => api.captions(src),
    })),
    combine: (results) => results.map(({ data }) => data),
  });

  return useMemo(() => {
    if (!timeline || files.length === 0) return timeline;
    const withWords = (clip: Clip): Clip => {
      const src = captionFile(timeline, clip);
      if (clip.kind !== CLIP_KIND.subtitle || src === undefined) return clip;
      return { ...clip, cues: words[files.indexOf(src)] };
    };
    const tracks = timeline.tracks.map((track) => ({
      ...track,
      clips: track.clips.map(withWords),
    }));
    return { ...timeline, tracks };
  }, [timeline, files, words]);
};
