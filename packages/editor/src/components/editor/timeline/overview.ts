/** A stretch of the whole timeline as fractions, 0 at the start and 1 at the end. */
export type OverviewWindow = { from: number; to: number };

type Limits = { min: number; max: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Which part of the timeline the lanes show, for the overview bar under them. */
export const windowOf = (view: {
  scrollLeft: number;
  laneWidth: number;
  zoom: number;
  totalSeconds: number;
}): OverviewWindow => {
  const start = view.scrollLeft / view.zoom;
  const visible = view.laneWidth / view.zoom;
  return {
    from: clamp(start / view.totalSeconds, 0, 1),
    to: clamp((start + visible) / view.totalSeconds, 0, 1),
  };
};

/** The zoom (pixels per second) that fits a window's stretch into the lanes, and the scroll that puts it there. */
export const viewFromWindow = (
  window: OverviewWindow,
  space: { laneWidth: number; totalSeconds: number },
  limits: Limits,
) => {
  const seconds = (window.to - window.from) * space.totalSeconds;
  const zoom = clamp(space.laneWidth / seconds, limits.min, limits.max);
  return { zoom, scrollLeft: window.from * space.totalSeconds * zoom };
};

/** The scroll that keeps the moment under the pointer in place when the zoom changes. */
export const zoomAround = (
  view: { scrollLeft: number; pointer: number; zoom: number },
  nextZoom: number,
) => Math.max(0, ((view.scrollLeft + view.pointer) / view.zoom) * nextZoom - view.pointer);
