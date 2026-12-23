import { parseColor } from "clavid-engine/timeline";

const hexPair = (channel: number) =>
  Math.round(Math.min(255, Math.max(0, channel)))
    .toString(16)
    .padStart(2, "0");

/** The colour without its see-through part, as the browser's colour picker takes it. */
export const solidHex = (colour: string) => {
  const [red, green, blue] = parseColor(colour);
  return `#${hexPair(red)}${hexPair(green)}${hexPair(blue)}`;
};

/** The picked colour, as see-through as the one it replaces unless that one could not be seen at all. */
export const withSameAlpha = (picked: string, before: string) => {
  const [, , , alpha] = parseColor(before);
  if (alpha === 1 || alpha === 0) return picked;
  return `${picked}${hexPair(alpha * 255)}`;
};
