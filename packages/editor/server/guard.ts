const LOCAL_NAMES = ["127.0.0.1", "localhost"] as const;
const READING: readonly string[] = ["GET", "HEAD"];
/** What a browser says about a request that one of our own pages, or the address bar, made. */
const OWN_SITES: readonly string[] = ["same-origin", "none"];
const APP_PAGE = "/";

const refuse = (reason: string) => new Response(reason, { status: 403 });

/** Refuses requests other websites could make this browser send: only the editor's own pages may read or change videos. */
export const refused = (request: Request, port: number): Response | undefined => {
  const hosts = LOCAL_NAMES.map((name) => `${name}:${port}`);
  if (!hosts.includes(request.headers.get("host") ?? "")) return refuse("unknown host");
  const origin = request.headers.get("origin");
  if (origin !== null && !hosts.some((host) => origin === `http://${host}`))
    return refuse("another website cannot use this editor");
  const site = request.headers.get("sec-fetch-site");
  const openingApp = READING.includes(request.method) && new URL(request.url).pathname === APP_PAGE;
  if (site !== null && !OWN_SITES.includes(site) && !openingApp)
    return refuse("another website cannot use this editor");
  return undefined;
};

/** Pages load nothing from the web but the fonts a video names; `allowRemote` adds its pictures, clips and sound. */
export const pagePolicy = (allowRemote: boolean) => {
  const remote = allowRemote ? " https: http:" : "";
  return [
    "default-src 'self'",
    `img-src 'self' data: blob:${remote}`,
    `media-src 'self' data: blob:${remote}`,
    `connect-src 'self'${remote}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
};

/** A media file opened on its own (an SVG can hold a script) runs nothing and reaches nothing. */
export const FILE_POLICY = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
