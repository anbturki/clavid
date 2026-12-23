import path from "node:path";
import type { McpUiResourceCsp } from "@modelcontextprotocol/ext-apps";

const LOOPBACK = "127.0.0.1";

const bundle = async (file: string) => {
  const { outputs } = await Bun.build({
    entrypoints: [path.join(import.meta.dir, file)],
    target: "browser",
  });
  return (await outputs[0]?.text()) ?? "";
};

/** What a chat app lets a page load: MCP Apps spec 2026-01-26, "Content Security Policy Enforcement". */
const policy = ({ resourceDomains = [], connectDomains = [] }: McpUiResourceCsp) => {
  const resources = resourceDomains.join(" ");
  return [
    "default-src 'none'",
    `script-src 'self' 'unsafe-inline' ${resources}`,
    `style-src 'self' 'unsafe-inline' ${resources}`,
    `connect-src 'self' ${connectDomains.join(" ")}`,
    `img-src 'self' data: ${resources}`,
    `font-src 'self' ${resources}`,
    `media-src 'self' data: ${resources}`,
    "frame-src 'none'",
    "object-src 'none'",
  ].join("; ");
};

const page = (script: string, body: string, headers: Record<string, string> = {}) =>
  new Response(
    `<!doctype html><html style="height:100%"><meta charset="utf-8"><body style="margin:0;height:100%" ${body}><script type="module">${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
    { headers: { "content-type": "text/html", ...headers } },
  );

/** A chat window on one origin and its sandbox on another. */
export const serveChat = async () => {
  const [host, sandbox] = await Promise.all([bundle("host.ts"), bundle("sandbox.ts")]);
  const inner = Bun.serve({
    hostname: LOOPBACK,
    port: 0,
    fetch: (request) => {
      const csp = JSON.parse(new URL(request.url).searchParams.get("csp") ?? "{}");
      return page(sandbox, "", { "content-security-policy": policy(csp) });
    },
  });
  const outer = Bun.serve({
    hostname: LOOPBACK,
    port: 0,
    fetch: () => page(host, `data-sandbox="http://${LOOPBACK}:${inner.port}"`),
  });
  return {
    url: `http://${LOOPBACK}:${outer.port}/`,
    stop: () => Promise.all([inner.stop(true), outer.stop(true)]),
  };
};
