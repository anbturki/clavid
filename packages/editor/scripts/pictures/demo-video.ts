import type { Clip, Element, Timeline } from "clavid-engine/timeline";

const FPS = 30;
const seconds = (count: number) => Math.round(count * FPS);

const PICTURES = [
  { id: "cliffs", src: "starfall-nebula.jpg", label: "Cosmic cliffs", from: 0, to: 5 },
  { id: "jupiter", src: "starfall-planet.jpg", label: "Jupiter", from: 5, to: 9 },
  { id: "pillars", src: "starfall-pillars.jpg", label: "Mystic Mountain", from: 9, to: 14 },
  { id: "tarantula", src: "crystal-turn-nebula.jpg", label: "Tarantula", from: 14, to: 18 },
] as const;

const picture = ({ id, label, from, to }: (typeof PICTURES)[number]): Clip => ({
  id,
  kind: "image",
  asset: id,
  label,
  start: seconds(from),
  duration: seconds(to - from),
  fit: "cover",
  keyframes: {
    scale: [
      { frame: 0, value: 1.02 },
      { frame: seconds(to - from), value: 1.14 },
    ],
  },
  transitionIn: from === 0 ? undefined : { kind: "fade", duration: 12 },
});

const line = (id: string, name: string, props: Element["props"]): Element => ({
  id,
  name,
  primitive: "text",
  props: { x: 130, width: 1300, color: "#FFFFFF", font: "Space Grotesk", ...props },
});

const title: Clip = {
  id: "title",
  kind: "composition",
  label: "Title",
  start: seconds(0.5),
  duration: seconds(4.2),
  transitionOut: { kind: "fade", duration: 12 },
  elements: [
    {
      id: "accent",
      name: "Amber line",
      primitive: "shape",
      geometry: "box",
      props: { x: 130, y: 330, width: 120, height: 10, fill: "#F2B33D" },
      keyframes: {
        width: [
          { frame: 0, value: 0 },
          { frame: 18, value: 120, easing: "easeOutCubic" },
        ],
      },
    },
    {
      ...line("headline", "Headline", {
        y: 370,
        height: 330,
        text: "Postcards\nfrom space",
        fontSize: 150,
        fontWeight: 700,
        lineHeight: 1,
      }),
      keyframes: {
        opacity: [
          { frame: 4, value: 0 },
          { frame: 22, value: 1 },
        ],
        y: [
          { frame: 4, value: 420 },
          { frame: 26, value: 370, easing: "easeOutCubic" },
        ],
      },
    },
    line("subtitle", "Subtitle", {
      y: 710,
      height: 60,
      text: "Four places nobody has been",
      fontSize: 44,
      fontWeight: 500,
    }),
  ],
};

const label = (id: string, text: string, from: number, to: number): Clip => ({
  id,
  kind: "composition",
  label: text,
  start: seconds(from),
  duration: seconds(to - from),
  transitionIn: { kind: "slide", duration: 10 },
  transitionOut: { kind: "fade", duration: 10 },
  elements: [
    line(`${id}-name`, "Place", { y: 120, height: 110, text, fontSize: 88, fontWeight: 700 }),
  ],
});

/** Several tracks at once, so the pictures of the editor show what a real project looks like. */
export const DEMO_VIDEO: Timeline = {
  version: 1,
  width: 1920,
  height: 1080,
  fps: FPS,
  durationInFrames: seconds(18),
  background: "#05070D",
  assets: {
    ...Object.fromEntries(PICTURES.map(({ id, src }) => [id, { src }])),
    hum: { src: "deep-space-hum.mp3" },
    chime: { src: "chime.mp3" },
  },
  tracks: [
    { id: "pictures", clips: PICTURES.map(picture) },
    {
      id: "titles",
      clips: [
        title,
        label("place-jupiter", "Jupiter", 5.5, 8.7),
        label("place-pillars", "Mystic Mountain", 9.6, 13.6),
        label("place-tarantula", "Tarantula Nebula", 14.5, 17.6),
      ],
    },
    {
      id: "captions",
      clips: [
        {
          id: "words",
          kind: "subtitle",
          label: "Captions",
          start: seconds(5.4),
          duration: seconds(12),
          box: { x: 260, y: 860, width: 1400, height: 160 },
          cues: [
            { start: 0, end: 3.2, text: "A storm wider than Earth, still turning." },
            { start: 4, end: 8, text: "Mountains of gas, three light years tall." },
            { start: 9, end: 12, text: "And a spider made of newborn stars." },
          ],
          style: {
            fontSize: 46,
            fontWeight: 600,
            background: "#05070DCC",
            padding: 18,
            radius: 14,
          },
        },
      ],
    },
    {
      id: "hum",
      clips: [
        {
          id: "hum",
          kind: "audio",
          asset: "hum",
          label: "Deep space hum",
          start: 0,
          duration: seconds(18),
          volume: 0.6,
        },
      ],
    },
    {
      id: "chimes",
      clips: PICTURES.slice(1).map(({ id, from }) => ({
        id: `chime-${id}`,
        kind: "audio",
        asset: "chime",
        label: "Chime",
        start: seconds(from),
        duration: seconds(2),
      })),
    },
  ],
};
