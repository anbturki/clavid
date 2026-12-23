import { existsSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { EDIT_ERROR, EditError } from "clavid-engine";
import { z } from "zod";
import { type Folder, nameSchema } from "./folder";
import { exclusively } from "./lock";
import type { Timelines } from "./timelines";

const EXTENSION = ".json";
const LONGEST_NAME = 80;
const DELETED = /^(.+)\.\d+$/;

/** `<name>.<when it was deleted>`: what brings a deleted video back. */
export const deletedSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}\.\d+$/);

export class NameTaken extends Error {
  constructor(name: string) {
    super(`there is already a video called "${name}"`);
    this.name = "NameTaken";
  }
}

const sameFile = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Creates, copies, renames and deletes whole videos. A deleted one waits in `.clavid/deleted`, with its history. */
export const createVideoFiles = (folder: Folder, timelines: Timelines) => {
  const fileOf = (name: string) =>
    path.join(folder.timelines, `${nameSchema.parse(name)}${EXTENSION}`);
  const historyOf = (name: string) =>
    path.join(folder.history, `${nameSchema.parse(name)}${EXTENSION}`);
  const deletedFile = (id: string) => path.join(folder.deleted, `${id}${EXTENSION}`);
  const deletedHistory = (id: string) => path.join(folder.deleted, `${id}.history${EXTENSION}`);

  const alone = <T>(name: string, change: () => T): T =>
    exclusively(`${historyOf(name)}.lock`, change);
  const taken = (name: string) =>
    timelines.list().some((video) => sameFile(video.name, name)) || existsSync(fileOf(name));

  const assertFree = (name: string) => {
    if (taken(name)) throw new NameTaken(name);
  };

  const assertThere = (name: string) => {
    if (!existsSync(fileOf(name)))
      throw new EditError(EDIT_ERROR.not_found, `no saved video "${name}"`);
  };

  const moveIfThere = (from: string, to: string) => {
    if (existsSync(from)) renameSync(from, to);
  };

  /** A history left by a video whose file was removed by hand belongs to that video, not to a new one of its name. */
  const setAsideHistory = (name: string) => {
    const file = historyOf(name);
    moveIfThere(file, `${file}.${Date.now()}.replaced`);
  };

  const freeCopyName = (name: string) => {
    for (let copy = 1; ; copy++) {
      const ending = copy === 1 ? "-copy" : `-copy-${copy}`;
      const candidate = `${name.slice(0, LONGEST_NAME - ending.length)}${ending}`;
      if (!taken(candidate)) return candidate;
    }
  };

  const create = (name: string, video: unknown) => {
    assertFree(name);
    setAsideHistory(name);
    timelines.save(name, video);
    return { name };
  };

  return {
    assertFree,
    create,
    copy: (name: string) => create(freeCopyName(name), timelines.read(name).timeline),
    rename: (name: string, to: string) =>
      alone(name, () => {
        assertThere(name);
        if (!sameFile(name, to)) {
          assertFree(to);
          setAsideHistory(to);
        }
        moveIfThere(historyOf(name), historyOf(to));
        renameSync(fileOf(name), fileOf(to));
        return { name: to };
      }),
    remove: (name: string) =>
      alone(name, () => {
        assertThere(name);
        const deleted = `${name}.${Date.now()}`;
        mkdirSync(folder.deleted, { recursive: true });
        moveIfThere(historyOf(name), deletedHistory(deleted));
        renameSync(fileOf(name), deletedFile(deleted));
        return { deleted };
      }),
    restore: (deleted: string) => {
      const [, name = ""] = DELETED.exec(deletedSchema.parse(deleted)) ?? [];
      return alone(name, () => {
        if (!existsSync(deletedFile(deleted)))
          throw new EditError(EDIT_ERROR.not_found, `no deleted video "${name}"`);
        assertFree(name);
        setAsideHistory(name);
        moveIfThere(deletedHistory(deleted), historyOf(name));
        renameSync(deletedFile(deleted), fileOf(name));
        return { name };
      });
    },
  };
};
export type VideoFiles = ReturnType<typeof createVideoFiles>;
