/** The chat app's own colours and fonts, with fallbacks. Inline, the card is as tall as its content; a tall video is made narrower instead of filling the chat. */
export const PLAYER_STYLES = `
html, body { margin: 0; background: transparent; }
body {
  font-family: var(--font-sans, system-ui, sans-serif);
  font-size: var(--font-text-sm-size, 13px);
  color: var(--color-text-primary, light-dark(#1f1f1f, #ececec));
}
#app {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: var(--inset-top, 0px) var(--inset-right, 0px) var(--inset-bottom, 0px) var(--inset-left, 0px);
}
.fullscreen, .fullscreen body, .fullscreen #app { height: 100%; }
.box {
  position: relative;
  align-self: center;
  width: 100%;
  max-width: calc(480px * var(--aspect));
  aspect-ratio: var(--aspect);
  background: #000;
  border-radius: var(--border-radius-md, 8px);
  overflow: hidden;
}
.fullscreen .box { flex: 1; min-height: 0; max-width: none; aspect-ratio: auto; border-radius: 0; }
.stage { position: absolute; inset: 0; }
.controls { display: flex; align-items: center; gap: 8px; }
button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
button[hidden] { display: none; }
button:hover { background: var(--color-background-secondary, rgba(127, 127, 127, 0.18)); }
button:focus-visible, .position:focus-visible { outline: 2px solid var(--color-ring-primary, #f5a524); outline-offset: 2px; }
svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.position {
  flex: 1;
  min-width: 60px;
  height: 16px;
  margin: 0;
  appearance: none;
  background: linear-gradient(to right, #f5a524 var(--played, 0%), rgba(127, 127, 127, 0.3) 0) center / 100% 4px no-repeat;
  cursor: pointer;
}
.position::-webkit-slider-thumb { appearance: none; width: 14px; height: 14px; border-radius: 50%; background: #f5a524; }
.position::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 50%; background: #f5a524; }
.time { font-variant-numeric: tabular-nums; color: var(--color-text-secondary, light-dark(#666, #aaa)); }
.status { color: var(--color-text-secondary, light-dark(#666, #aaa)); }
.status:empty { display: none; }
`;
