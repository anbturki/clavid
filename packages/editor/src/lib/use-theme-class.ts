import { useLayoutEffect } from "react";
import { EDITOR_THEME, useEditorTheme } from "./editor-theme";

/** Puts the chosen theme on the page itself, so menus and dialogs drawn outside the editor follow it. */
export const useThemeClass = () => {
  const theme = useEditorTheme();
  useLayoutEffect(() => {
    document.documentElement.classList.toggle(EDITOR_THEME.dark, theme === EDITOR_THEME.dark);
  }, [theme]);
  return theme;
};
