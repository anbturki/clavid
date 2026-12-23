const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export const timeAgo = (at: number) => {
  const seconds = (Date.now() - at) / 1000;
  const unit = UNITS.find(([, size]) => seconds >= size);
  if (!unit) return "just now";
  return format.format(-Math.floor(seconds / unit[1]), unit[0]);
};

export const clock = (frame: number, fps: number) => {
  const total = frame / fps;
  const minutes = Math.floor(total / 60);
  return `${minutes}:${Math.floor(total % 60)
    .toString()
    .padStart(2, "0")}`;
};
