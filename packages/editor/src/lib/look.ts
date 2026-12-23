import {
  COLOR_TOKENS,
  type ColorToken,
  FONT_TOKENS,
  type FontToken,
  isColor,
  type OpCall,
  type Timeline,
  tokenValues,
} from "clavid-engine/timeline";
import { createContext, useContext } from "react";

export const LOOK_COLOURS = {
  primary: "Main colour",
  secondary: "Second colour",
  accent: "Accent",
  background: "Background",
  surface: "Panels",
  foreground: "Text",
  muted: "Quiet text",
} as const satisfies Record<ColorToken, string>;

export const LOOK_FONTS = {
  fontHeading: "Title font",
  fontBody: "Text font",
} as const satisfies Record<FontToken, string>;

/** Google Fonts that work well in videos. */
export const FONTS = [
  "Anton",
  "Archivo",
  "Bebas Neue",
  "Bricolage Grotesque",
  "Cairo",
  "DM Mono",
  "DM Sans",
  "DM Serif Display",
  "Fraunces",
  "IBM Plex Sans",
  "Instrument Serif",
  "Inter",
  "JetBrains Mono",
  "Lora",
  "Manrope",
  "Montserrat",
  "Noto Sans Arabic",
  "Noto Sans JP",
  "Oswald",
  "Playfair Display",
  "Poppins",
  "Press Start 2P",
  "Roboto",
  "Space Grotesk",
  "Tajawal",
] as const;

export type Look = Readonly<Record<string, string | number>>;

/** Every colour and font a video has, its own over the usual ones. */
export const lookOf = (timeline: Pick<Timeline, "theme">): Look => tokenValues(timeline.theme);

const LookContext = createContext<Look>(tokenValues());
export const LookProvider = LookContext.Provider;
export const useLook = () => useContext(LookContext);

const FALLBACK_COLOUR = "#FFFFFF";

export const lookColour = (look: Look, token: string) => {
  const value = look[token];
  return isColor(value) ? value : FALLBACK_COLOUR;
};

export const lookFont = (look: Look, token: string) => String(look[token] ?? FONTS[0]);

export const lookOp = (token: string, value: string): OpCall => ({
  op: "update_canvas",
  input: { theme: { [token]: value } },
});

/** The whole look as text values, so it is complete wherever it is used next. */
export const lookTokens = (look: Look) =>
  Object.fromEntries(
    [...COLOR_TOKENS, ...FONT_TOKENS].map((token) => [token, String(look[token])]),
  );
