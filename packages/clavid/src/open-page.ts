const OPENERS: Partial<Record<NodeJS.Platform, readonly [string, ...string[]]>> = {
  darwin: ["open"],
  linux: ["xdg-open"],
  win32: ["cmd", "/c", "start", ""],
};

/** Opens a page in the person's own browser. The address is also printed, so a computer without one is fine. */
export const openPage = (url: string) => {
  const opener = OPENERS[process.platform];
  if (!opener || !Bun.which(opener[0])) return;
  Bun.spawn([...opener, url], { stdin: "ignore", stdout: "ignore", stderr: "ignore" }).unref();
};
