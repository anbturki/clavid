type Size = { width: number; height: number };

/** Standard sizes by their short side, as people know them. */
export const STANDARD_SIZES = [
  { name: "SD", short: 480 },
  { name: "HD", short: 720 },
  { name: "Full HD", short: 1080 },
  { name: "2K", short: 1440 },
  { name: "4K", short: 2160 },
] as const;

export const shortSide = (size: Size) => Math.min(size.width, size.height);

export const even = (value: number) => Math.round(value / 2) * 2;

export const resolutionName = (size: Size) => {
  const short = shortSide(size);
  return STANDARD_SIZES.find((standard) => standard.short === short)?.name ?? `${short}p`;
};

export const dimensions = (size: Size) => `${size.width} × ${size.height}`;

const COMMON_RATIOS = [
  [16, 9],
  [9, 16],
  [1, 1],
  [4, 5],
  [5, 4],
  [4, 3],
  [3, 4],
  [3, 2],
  [2, 3],
  [16, 10],
  [21, 9],
] as const;

const SAME_SHAPE = 0.02;
const LARGEST_TERM = 32;

const greatestDivisor = (a: number, b: number): number => (b === 0 ? a : greatestDivisor(b, a % b));

/** The shape as people write it: "16:9", a common ratio when the size is a pixel or two off, else "2.39:1". */
export const aspectRatio = (size: Size) => {
  const ratio = size.width / size.height;
  const common = COMMON_RATIOS.find(([w, h]) => Math.abs(ratio / (w / h) - 1) < SAME_SHAPE);
  if (common) return `${common[0]}:${common[1]}`;
  const divisor = greatestDivisor(size.width, size.height);
  const [w, h] = [size.width / divisor, size.height / divisor];
  if (Math.max(w, h) <= LARGEST_TERM) return `${w}:${h}`;
  return ratio >= 1 ? `${ratio.toFixed(2)}:1` : `1:${(1 / ratio).toFixed(2)}`;
};

export const orientationName = (size: Size) => {
  if (size.width === size.height) return "Square";
  return size.width > size.height ? "Horizontal" : "Vertical";
};
