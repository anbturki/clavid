/** The finished videos a new one can start from; the build copies their files from the repo's `examples/`. */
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
