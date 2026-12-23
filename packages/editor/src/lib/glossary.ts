import type { ClipKind } from "clavid-engine/timeline";

/** The words people see for editor concepts; screens import these instead of spelling them again. */
export const WORDS = { export: "Export", values: "Values" } as const;

export const GENERIC_ERROR = "Something went wrong. Try again.";

export const CLIP_KIND_LABELS = {
  solid: "Colour",
  text: "Text",
  image: "Image",
  video: "Video",
  audio: "Audio",
  subtitle: "Captions",
  composition: "Composition",
} as const satisfies Record<ClipKind, string>;

export const clipKindLabel = (kind: ClipKind) => CLIP_KIND_LABELS[kind];

/** "holdSeconds", "hold_seconds" and "hold-seconds" all read "Hold seconds"; all-caps words such as "URL" or "X" keep their case. */
export const humanize = (key: string) => {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_\-.]+/)
    .filter((word) => word !== "")
    .map((word) => (/^[A-Z]+$/.test(word) ? word : word.toLowerCase()));
  const sentence = words.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
};

/** A video's file name in words: "my-first_video" reads "My first video". */
export const projectTitle = humanize;
