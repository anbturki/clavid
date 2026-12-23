import {
  AppBridge,
  getToolUiResourceUri,
  isToolVisibilityModelOnly,
  type McpUiResourceCsp,
  PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";

type Tool = { name: string; _meta?: Record<string, unknown> };
type Answer = Parameters<AppBridge["sendToolResult"]>[0];
type Page = { contents: { text?: string; _meta?: { ui?: { csp?: McpUiResourceCsp } } }[] };

declare global {
  interface Window {
    listTools(): Promise<Tool[]>;
    readResource(uri: string): Promise<Page>;
    callTool(name: string, args: Record<string, unknown>): Promise<Answer>;
    showTool(name: string, args: Record<string, unknown>): Promise<void>;
    told: unknown[];
  }
}

const PROXY_READY = "ui/notifications/sandbox-proxy-ready";
const INLINE = "inline";
const FULLSCREEN = "fullscreen";

window.told = [];
/** Calls a tool and shows its page as a chat app does: in a sandboxed frame on another origin. */
window.showTool = async (name, args) => {
  const tools = await window.listTools();
  const uri = getToolUiResourceUri(tools.find((tool) => tool.name === name) ?? {});
  if (!uri) throw new Error(`${name} has no page`);
  const [content] = (await window.readResource(uri)).contents;
  const csp = content?._meta?.ui?.csp;
  const result = await window.callTool(name, args);

  const frame = document.createElement("iframe");
  frame.style.cssText = "display:block;border:0;width:640px;height:200px";
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  const ready = new Promise<void>((resolve) => {
    window.addEventListener("message", (event) => {
      if (event.source === frame.contentWindow && event.data?.method === PROXY_READY) resolve();
    });
  });
  frame.src = `${document.body.dataset.sandbox}/?csp=${encodeURIComponent(JSON.stringify(csp ?? {}))}`;
  document.body.append(frame);
  await ready;

  const bridge = new AppBridge(
    null,
    { name: "test chat", version: "1.0.0" },
    { serverTools: {}, updateModelContext: { text: {} } },
    {
      hostContext: {
        theme: "light",
        displayMode: INLINE,
        availableDisplayModes: [INLINE, FULLSCREEN],
      },
    },
  );
  bridge.oncalltool = async (call) => {
    const tool = tools.find((candidate) => candidate.name === call.name);
    if (!tool || isToolVisibilityModelOnly(tool)) throw new Error(`${call.name} is not for pages`);
    return window.callTool(call.name, call.arguments ?? {});
  };
  bridge.onupdatemodelcontext = async (context) => {
    window.told.push(context);
    return {};
  };
  bridge.onrequestdisplaymode = async ({ mode }) => {
    frame.style.cssText =
      mode === FULLSCREEN
        ? "position:fixed;inset:0;border:0;width:100%;height:100%"
        : "display:block;border:0;width:640px;height:200px";
    return { mode };
  };
  bridge.onsizechange = ({ height }) => {
    if (height && frame.style.position !== "fixed") frame.style.height = `${height}px`;
  };
  const started = new Promise<void>((resolve) => {
    bridge.oninitialized = () => resolve();
  });
  const view = frame.contentWindow;
  if (!view) throw new Error("no frame");
  await bridge.connect(new PostMessageTransport(view, view));
  await bridge.sendSandboxResourceReady({ html: content?.text ?? "", csp });
  await started;
  await bridge.sendToolInput({ arguments: args });
  await bridge.sendToolResult(result);
};
