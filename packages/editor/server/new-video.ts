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

/** The finished videos a new one can start from; their files are in `examples/`. */
export const EXAMPLES = [
  { name: "product-launch", title: "Product launch", about: "Wide, 30 seconds" },
  { name: "kinetic-quote", title: "Moving quote", about: "Tall, 8 seconds" },
  { name: "logo-reveal", title: "Logo reveal", about: "Square, 5 seconds" },
  { name: "update", title: "What's new", about: "Square, 20 seconds" },
  { name: "chart-race", title: "Chart race", about: "Wide, 15 seconds" },
  { name: "history-timeline", title: "Story in dates", about: "Wide, 30 seconds" },
  { name: "meet-the-team", title: "Meet the team", about: "Square, 13 seconds" },
  { name: "crystal-turn", title: "Game trailer", about: "Wide, 16 seconds" },
] as const;
export type ExampleName = (typeof EXAMPLES)[number]["name"];
export const EXAMPLE_NAMES = EXAMPLES.map(({ name }) => name);
export const EXAMPLES_PATH = "/examples";
