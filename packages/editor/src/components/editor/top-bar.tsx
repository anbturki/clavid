import { Button, Tooltip } from "@anbase/components";
import {
  ArrowLeft,
  Download,
  Keyboard,
  LayoutPanelTop,
  Moon,
  Redo2,
  Sun,
  Undo2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { EDITOR_THEME, setEditorTheme, useEditorTheme } from "@/lib/editor-theme";
import { projectTitle, WORDS } from "@/lib/glossary";

const UPDATED_FOR_MS = 2500;

type TopBarProps = {
  name: string;
  length: string;
  onBack: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  revision: number;
  onResetLayout: () => void;
  /** Left out, there is no list of shortcuts to show. */
  onShortcuts?: () => void;
  onExport: () => void;
};

/** True for a moment after each new revision, so the live dot can pulse when the video changes. */
const useJustUpdated = (revision: number) => {
  const [updated, setUpdated] = useState(false);
  const first = useRef(revision);
  useEffect(() => {
    if (revision === first.current) return;
    setUpdated(true);
    const timer = setTimeout(() => setUpdated(false), UPDATED_FOR_MS);
    return () => clearTimeout(timer);
  }, [revision]);
  return updated;
};

const LiveStatus: React.FC<{ revision: number }> = ({ revision }) => {
  const updated = useJustUpdated(revision);
  return (
    <Tooltip content="Changes your agent makes show up here as they happen">
      <span className="flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        <span className="relative flex size-1.5">
          {updated && (
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500 motion-reduce:hidden" />
          )}
          <span className="relative size-1.5 rounded-full bg-emerald-500" />
        </span>
        {updated ? "Updated" : "Live"}
      </span>
    </Tooltip>
  );
};

const ThemeToggle: React.FC = () => {
  const theme = useEditorTheme();
  const dark = theme === EDITOR_THEME.dark;
  const label = dark ? "Switch to light" : "Switch to dark";
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        onClick={() => setEditorTheme(dark ? EDITOR_THEME.light : EDITOR_THEME.dark)}
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  );
};

/** The editor's header on the frame: back and brand, the video centred with its size, length and live state, then view and export. */
export const TopBar: React.FC<TopBarProps> = (p) => {
  return (
    <header className="grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 pr-3">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex w-[60px] shrink-0 justify-center">
          <Tooltip content="All videos" side="right">
            <Button variant="ghost" size="icon-sm" onClick={p.onBack} aria-label="All videos">
              <ArrowLeft />
            </Button>
          </Tooltip>
        </div>
        <Logo markClassName="size-6" />
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-sm font-semibold">{projectTitle(p.name)}</h1>
        <span className="hidden shrink-0 text-xs text-muted-foreground tabular-nums md:inline">
          {p.length}
        </span>
        <LiveStatus revision={p.revision} />
      </div>
      <div className="flex items-center justify-end gap-1">
        <Tooltip content="Undo (Ctrl or Cmd + Z)">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={p.onUndo}
            disabled={!p.canUndo}
            aria-label="Undo"
          >
            <Undo2 />
          </Button>
        </Tooltip>
        <Tooltip content="Redo (Shift + Ctrl or Cmd + Z)">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={p.onRedo}
            disabled={!p.canRedo}
            aria-label="Redo"
          >
            <Redo2 />
          </Button>
        </Tooltip>
        <Tooltip content="Reset panel sizes">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={p.onResetLayout}
            aria-label="Reset panel sizes"
          >
            <LayoutPanelTop />
          </Button>
        </Tooltip>
        {p.onShortcuts && (
          <Tooltip content="Keyboard shortcuts (?)">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={p.onShortcuts}
              aria-label="Keyboard shortcuts"
            >
              <Keyboard />
            </Button>
          </Tooltip>
        )}
        <ThemeToggle />
        <Button size="sm" onClick={p.onExport} className="ml-1 font-bold">
          <Download />
          {WORDS.export}
        </Button>
      </div>
    </header>
  );
};
