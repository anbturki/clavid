const START = "00:00:00:00";

const pad = (value: number, digits = 2) => String(value).padStart(digits, "0");

/** `HH:MM:SS:FF`, the frame-accurate time editors show; frame digits widen past 99 fps. */
export const timecode = (frame: number, fps: number) => {
  const rate = Math.round(fps);
  if (!Number.isFinite(rate) || rate <= 0) return START;
  const at = Math.max(0, Math.floor(frame));
  const totalSeconds = Math.floor(at / rate);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const frameDigits = Math.max(2, String(rate - 1).length);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(at % rate, frameDigits)}`;
};
