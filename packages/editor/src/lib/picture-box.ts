export type Point = { x: number; y: number };
/** A drawn box as seen on the preview: its top left, and how far one of its own pixels goes right and down. */
export type Axes = { origin: Point; right: Point; down: Point };

export type PictureBox = {
  own: Axes;
  parent: Axes;
  /** The box's size in its own pixels. */
  size: { width: number; height: number };
  /** The point it turns and grows around, in its own pixels. */
  anchor: Point;
  /** False in a row or column, where the group decides the place. */
  free: boolean;
};

const DOT = "position:absolute;width:0;height:0;margin:0;padding:0;border:0;visibility:hidden";

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const over = (a: Point, by: number): Point => ({ x: a.x / by, y: a.y / by });

/** Reads the axes with a dot placed at three corners, so every turn, scale and tilt around the box counts. */
const axesOf = (node: HTMLElement): Axes => {
  const dot = node.ownerDocument.createElement("div");
  dot.style.cssText = DOT;
  node.append(dot);
  const at = (x: number, y: number): Point => {
    dot.style.left = `${x - node.clientLeft}px`;
    dot.style.top = `${y - node.clientTop}px`;
    const { left, top } = dot.getBoundingClientRect();
    return { x: left, y: top };
  };
  const width = Math.max(1, node.offsetWidth);
  const height = Math.max(1, node.offsetHeight);
  const origin = at(0, 0);
  const right = over(minus(at(width, 0), origin), width);
  const down = over(minus(at(0, height), origin), height);
  dot.remove();
  return { origin, right, down };
};

export const measure = (node: HTMLElement): PictureBox | undefined => {
  const page = node.ownerDocument.defaultView;
  const parent = node.parentElement?.closest<HTMLElement>("[data-element], [data-clip], [lang]");
  if (!page || !parent) return undefined;
  const style = page.getComputedStyle(node);
  if (style.display === "contents") return undefined;
  const [x = 0, y = 0] = style.transformOrigin.split(" ").map(Number.parseFloat);
  return {
    own: axesOf(node),
    parent: axesOf(parent),
    size: { width: node.offsetWidth, height: node.offsetHeight },
    anchor: { x, y },
    free: style.position === "absolute",
  };
};

/** Where a point of the box is on the preview. */
export const onPicture = ({ origin, right, down }: Axes, { x, y }: Point): Point => ({
  x: origin.x + right.x * x + down.x * y,
  y: origin.y + right.y * x + down.y * y,
});

export const cornersOf = ({ own, size: { width, height } }: PictureBox): readonly Point[] => [
  onPicture(own, { x: 0, y: 0 }),
  onPicture(own, { x: width, y: 0 }),
  onPicture(own, { x: width, y: height }),
  onPicture(own, { x: 0, y: height }),
];

/** A distance on the preview, in the pixels of the box these axes belong to. */
export const inside = ({ right, down }: Axes, by: Point): Point => {
  const area = right.x * down.y - right.y * down.x;
  if (Math.abs(area) < 1e-9) return { x: 0, y: 0 };
  return {
    x: (by.x * down.y - by.y * down.x) / area,
    y: (by.y * right.x - by.x * right.y) / area,
  };
};

/** A distance in the box's own pixels, in the pixels of what it sits in. */
export const inParent = ({ own, parent }: PictureBox, by: Point): Point =>
  inside(parent, {
    x: own.right.x * by.x + own.down.x * by.y,
    y: own.right.y * by.x + own.down.y * by.y,
  });
