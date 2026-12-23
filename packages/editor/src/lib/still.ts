import { safeFileName } from "./file-name";
import { timecode } from "./timecode";

/** `<video>-HH-MM-SS-FF.jpg`: sorts by time and opens anywhere. */
export const stillFileName = (name: string, frame: number, fps: number) =>
  `${safeFileName(name)}-${timecode(frame, fps).replaceAll(":", "-")}.jpg`;
