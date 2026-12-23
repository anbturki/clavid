export const COPY = {
  appName: "Clavid player",
  loading: "Loading the video",
  loadingFiles: (percent: number) => `Loading pictures, clips and sound: ${percent}%`,
  play: "Play",
  pause: "Pause",
  soundOn: "Turn sound on",
  soundOff: "Turn sound off",
  fullscreen: "Full screen",
  exitFullscreen: "Leave full screen",
  position: "Position in the video",
  updated: "Updated",
  webFiles: "This video uses a file from the web, which cannot play in the chat.",
  tooBig: (names: readonly string[]) =>
    `Too big to play in the chat: ${names.join(", ")}. Open the editor to play it.`,
  cannotLoad: "The video could not load. Ask your agent to show it again.",
  cannotUpdate: "The newest change could not load. Trying again.",
  pausedAt: (name: string, frame: number, labels: readonly string[]) => {
    const where = `The person paused the video "${name}" at frame ${frame}`;
    return labels.length > 0 ? `${where}, on ${labels.join(", ")}.` : `${where}.`;
  },
} as const;
