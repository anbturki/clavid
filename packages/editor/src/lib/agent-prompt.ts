/** The video a copied prompt is about: its shown title and the timeline name the agent's tools take. */
export type PromptVideo = { title: string; name: string };

/** One clip, or one element inside a composition clip, named as the timeline shows it. */
export type PromptPiece = { label: string; kind: string; clipId: string; elementId?: string };

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

const pieceIds = ({ clipId, elementId }: PromptPiece) => {
  if (elementId === undefined) return `clip "${clipId}"`;
  return `clip "${clipId}", element "${elementId}"`;
};

/** Points the agent at exactly one piece by the clipId and elementId its edit ops take; the person types the change after it. */
export const piecePrompt = (video: PromptVideo, piece: PromptPiece) => {
  const noun = piece.elementId === undefined ? "clip" : "layer";
  const what = `the ${noun} "${oneLine(piece.label)}" (${piece.kind.toLowerCase()}, ${pieceIds(piece)})`;
  return `In Clavid, in the video "${video.title}" (timeline "${video.name}"), ${what}: `;
};
