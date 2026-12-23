import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { EXAMPLES } from "./src/example-list";

const PAPERS = ["LICENSE", "CREDITS.md"];

type Assets = { assets?: Record<string, { src: string }> };

/** Puts the examples a new video can start from in the package, so they work without a connection. */
const copyExamples = (from: string, to: string) => {
  for (const dir of ["videos", "covers"]) mkdirSync(resolve(to, dir), { recursive: true });
  const copy = (file: string) => cpSync(resolve(from, file), resolve(to, file));
  for (const paper of PAPERS) copy(paper);
  for (const { name } of EXAMPLES) {
    copy(`covers/${name}.jpg`);
    copy(`videos/${name}.json`);
    const { assets = {} }: Assets = JSON.parse(
      readFileSync(resolve(from, `videos/${name}.json`), "utf8"),
    );
    for (const { src } of Object.values(assets)) copy(`videos/${src}`);
  }
};

copyExamples(resolve(import.meta.dir, "../../examples"), resolve(import.meta.dir, "dist/examples"));
