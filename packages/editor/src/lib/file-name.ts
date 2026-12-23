const UNSAFE = /[^A-Za-z0-9._-]+/g;

/** Letters, digits, dots, dashes and underscores only, so the name opens on any file system. */
export const safeFileName = (text: string) => text.replace(UNSAFE, "-").replace(/^-+|-+$/g, "");

/** A media file's own name, without its folders or address. */
export const fileName = (src: string) => src.split(/[/:]/).pop() ?? src;
