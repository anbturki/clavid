import "./no-eval";
import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { version } from "../../../package.json";
import { shownSchema } from "../protocol";
import { type Screen, showCard } from "./card";
import { COPY } from "./copy";
import { el } from "./dom";

const INLINE = "inline";
const FULLSCREEN = "fullscreen";

const root = document.getElementById("app") ?? document.body;
const app = new App(
  { name: COPY.appName, version },
  { availableDisplayModes: [INLINE, FULLSCREEN] },
  { autoResize: true },
);

let isFull = false;
let close = () => {};

const applyContext = (context: McpUiHostContext | undefined) => {
  if (context?.theme) applyDocumentTheme(context.theme);
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (context?.displayMode) isFull = context.displayMode === FULLSCREEN;
  document.documentElement.classList.toggle(FULLSCREEN, isFull);
  for (const [side, inset] of Object.entries(context?.safeAreaInsets ?? {}))
    document.documentElement.style.setProperty(`--inset-${side}`, `${inset}px`);
};

const screen: Screen = {
  canFill: () => app.getHostContext()?.availableDisplayModes?.includes(FULLSCREEN) ?? false,
  isFull: () => isFull,
  toggle: async () => {
    const { mode } = await app.requestDisplayMode({ mode: isFull ? INLINE : FULLSCREEN });
    applyContext({ displayMode: mode });
  },
};

app.ontoolresult = (result) => {
  close();
  close = () => {};
  const shown = shownSchema.safeParse(result.structuredContent);
  if (shown.success) close = showCard(root, app, shown.data, screen);
  else root.replaceChildren(el("div", "status", COPY.cannotLoad));
};
app.onhostcontextchanged = applyContext;
app.onteardown = async () => {
  close();
  return {};
};

root.replaceChildren(el("div", "status", COPY.loading));
await app.connect();
applyContext(app.getHostContext());
