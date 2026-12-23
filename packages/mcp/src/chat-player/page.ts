import path from "node:path";
import { PLAYER_STYLES } from "./styles";

const ENTRY = path.join(import.meta.dir, "view", "main.ts");
const SCRIPT_CLOSE = /<\/script/gi;

const page = (script: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Clavid</title>
    <style>${PLAYER_STYLES}</style>
  </head>
  <body>
    <main id="app"></main>
    <script type="module">${script.replace(SCRIPT_CLOSE, "<\\/script")}</script>
  </body>
</html>
`;

const build = async () => {
  const result = await Bun.build({
    throw: false,
    entrypoints: [ENTRY],
    target: "browser",
    format: "esm",
    minify: true,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  });
  const [output] = result.outputs;
  if (!result.success || !output)
    throw new Error(`the player could not be built: ${result.logs.map(String).join("; ")}`);
  return page(await output.text());
};

let built: Promise<string> | undefined;

/** The player as one page with nothing to download but fonts. Built once; a failed build is tried again next time. */
export const playerPage = () => {
  if (built) return built;
  const attempt = build();
  built = attempt;
  attempt.catch(() => {
    built = undefined;
  });
  return attempt;
};
