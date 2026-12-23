import { existsSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";
import { EDIT_ERROR, EditError } from "clavid-engine";
import { nameSchema, readJson, writeJson } from "./folder";
import { exclusively } from "./lock";

const EXTENSION = ".json";
const LONGEST_ID = 80;

export type Problem = { path: string; message: string };

/** What a person or an agent tried to save cannot be used; each problem names the field to fix. */
export class NotUsable extends Error {
  constructor(readonly problems: readonly Problem[]) {
    super(problems.map((p) => `${p.path}: ${p.message}`).join("; "));
    this.name = "NotUsable";
  }
}

export type Unreadable = { id: string; problem: string };

type ShelfOptions<T> = {
  dir: string;
  deleted: string;
  lock: string;
  /** What one thing on the shelf is called, for messages. */
  what: string;
  check: (input: unknown) => T;
};

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** "Big Title" becomes "big-title"; a name with no English letter or digit takes `fallback`. */
export const idFrom = (name: string, fallback: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, LONGEST_ID - 5)
    .replace(/-+$/, "") || fallback;

/** One folder of small JSON files, each a thing people reuse. The file's name is its id. */
export const createShelf = <T extends { name: string }>(options: ShelfOptions<T>) => {
  const { dir, deleted, what, check } = options;
  const fileOf = (id: string) => path.join(dir, `${nameSchema.parse(id)}${EXTENSION}`);
  const alone = <R>(change: () => R): R => exclusively(options.lock, change);

  const ids = () =>
    readdirSync(dir)
      .filter((file) => file.endsWith(EXTENSION))
      .map((file) => path.basename(file, EXTENSION))
      .filter((id) => nameSchema.safeParse(id).success)
      .sort();

  const find = (id: string): T | undefined => {
    if (!nameSchema.safeParse(id).success) return undefined;
    const stored = readJson(fileOf(id));
    return stored === undefined ? undefined : check(stored);
  };

  const read = (id: string): T => {
    const found = find(id);
    if (!found) throw new EditError(EDIT_ERROR.not_found, `no ${what} "${id}"`);
    return found;
  };

  const freeId = (name: string) => {
    const base = idFrom(name, what);
    const taken = new Set(ids().map((id) => id.toLowerCase()));
    if (!taken.has(base)) return base;
    let copy = 2;
    while (taken.has(`${base}-${copy}`)) copy++;
    return `${base}-${copy}`;
  };

  return {
    find,
    read,
    /** Everything on the shelf by name; a file someone broke by hand is reported, not hidden. */
    list: (): { items: ({ id: string } & T)[]; unreadable: Unreadable[] } => {
      const items: ({ id: string } & T)[] = [];
      const unreadable: Unreadable[] = [];
      for (const id of ids()) {
        try {
          items.push({ ...read(id), id });
        } catch (error) {
          unreadable.push({ id, problem: messageOf(error) });
        }
      }
      items.sort((a, b) => a.name.localeCompare(b.name));
      return { items, unreadable };
    },
    /** Without an id it is new and gets a free one; with an id it replaces what is there. */
    save: (input: unknown, id?: string) =>
      alone(() => {
        const checked = check(input);
        if (id !== undefined) read(id);
        const target = id ?? freeId(checked.name);
        writeJson(fileOf(target), checked);
        return { id: target };
      }),
    remove: (id: string) =>
      alone(() => {
        if (!existsSync(fileOf(id)))
          throw new EditError(EDIT_ERROR.not_found, `no ${what} "${id}"`);
        const gone = `${id}.${Date.now()}`;
        renameSync(fileOf(id), path.join(deleted, `${what}.${gone}${EXTENSION}`));
        return { deleted: gone };
      }),
    restore: (gone: string) =>
      alone(() => {
        const id = gone.replace(/\.\d+$/, "");
        const from = path.join(deleted, `${what}.${gone}${EXTENSION}`);
        if (!existsSync(from))
          throw new EditError(EDIT_ERROR.not_found, `no deleted ${what} "${id}"`);
        const target = existsSync(fileOf(id)) ? freeId(id) : id;
        renameSync(from, fileOf(target));
        return { id: target };
      }),
  };
};
