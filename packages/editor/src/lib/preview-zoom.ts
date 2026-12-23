export const ZOOM_PRESETS = [25, 50, 75, 100, 150, 200] as const;
export type ZoomPreset = (typeof ZOOM_PRESETS)[number];

export const FIT = "fit";
export type Zoom = typeof FIT | ZoomPreset;

const EPSILON = 0.001;

/** How large the frame is drawn: the measured fit, or a preset percentage of the video's own size. */
export const scaleOf = (zoom: Zoom, fitScale: number) => (zoom === FIT ? fitScale : zoom / 100);

export const zoomIn = (zoom: Zoom, fitScale: number): Zoom => {
  const scale = scaleOf(zoom, fitScale);
  const above = ZOOM_PRESETS.find((preset) => preset / 100 > scale + EPSILON);
  return above ?? ZOOM_PRESETS[ZOOM_PRESETS.length - 1];
};

/** One preset down; below the smallest preset, or when fit is next, back to fit. */
export const zoomOut = (zoom: Zoom, fitScale: number): Zoom => {
  const scale = scaleOf(zoom, fitScale);
  const below = ZOOM_PRESETS.filter((preset) => preset / 100 < scale - EPSILON).at(-1);
  if (below === undefined) return FIT;
  const fitComesFirst = zoom !== FIT && fitScale < scale && fitScale > below / 100;
  return fitComesFirst ? FIT : below;
};

export const percent = (scale: number) => `${Math.round(scale * 100)}%`;
