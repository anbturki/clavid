export const NAME_TAKEN = "name_taken";

/** The shapes a new video can have. */
export const VIDEO_SHAPES = ["wide", "tall", "square", "portrait"] as const;
export type VideoShape = (typeof VIDEO_SHAPES)[number];

const SIZES = {
  wide: { width: 1920, height: 1080 },
  tall: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
} as const satisfies Record<VideoShape, { width: number; height: number }>;

const FPS = 30;
const SECONDS = 10;

export const blankVideo = (shape: VideoShape) => ({
  version: 1,
  ...SIZES[shape],
  fps: FPS,
  durationInFrames: FPS * SECONDS,
  assets: {},
  tracks: [],
});

export const EXAMPLES_PATH = "/examples";
