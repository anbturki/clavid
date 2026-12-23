const RULER_STEPS = [
  { seconds: 1, split: 4 },
  { seconds: 2, split: 4 },
  { seconds: 5, split: 5 },
  { seconds: 10, split: 5 },
  { seconds: 15, split: 3 },
  { seconds: 30, split: 6 },
  { seconds: 60, split: 6 },
  { seconds: 120, split: 4 },
  { seconds: 300, split: 5 },
] as const;

export type RulerStep = (typeof RULER_STEPS)[number];

const MIN_LABEL_SPACING_PX = 72;

/** The smallest labelled step that leaves room between labels at this zoom (pixels per second). */
export const rulerStep = (zoom: number): RulerStep =>
  RULER_STEPS.find((step) => step.seconds * zoom >= MIN_LABEL_SPACING_PX) ??
  RULER_STEPS[RULER_STEPS.length - 1];

export const rulerLabel = (seconds: number) => {
  if (seconds < 60) return `${seconds}s`;
  const rest = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${rest}`;
};
