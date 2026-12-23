import path from "node:path";
import { fileURLToPath } from "node:url";

const INSTALLER = path.join(
  path.dirname(fileURLToPath(import.meta.resolve("playwright-core"))),
  "cli.js",
);
const STDERR = 2;
const INSTALL = ["install", "--only-shell", "--no-remove", "chromium"];

/** Downloads the browser this engine renders with, once per computer; quick when it is already there. Progress goes to stderr. */
export const installBrowser = async () => {
  const child = Bun.spawn([process.execPath, INSTALLER, ...INSTALL], {
    stdin: "ignore",
    stdout: STDERR,
    stderr: "inherit",
  });
  const code = await child.exited;
  if (code !== 0) throw new Error("The browser that draws videos could not be downloaded.");
};
