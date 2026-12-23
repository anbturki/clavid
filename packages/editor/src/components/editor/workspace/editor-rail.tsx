import { Tooltip } from "@anbase/components";
import { cn } from "@anbase/ui";
import {
  History,
  Layers,
  LibraryBig,
  type LucideIcon,
  Plus,
  SlidersHorizontal,
} from "lucide-react";

export const EDITOR_PANELS = ["add", "library", "layers", "history", "details"] as const;
export type EditorPanel = (typeof EDITOR_PANELS)[number];

export const EDITOR_PANEL = {
  add: "add",
  library: "library",
  layers: "layers",
  history: "history",
  details: "details",
} as const satisfies { readonly [K in EditorPanel]: K };

export const PANEL_LOOK: Record<EditorPanel, { label: string; icon: LucideIcon }> = {
  add: { label: "Add", icon: Plus },
  library: { label: "Library", icon: LibraryBig },
  layers: { label: "Layers", icon: Layers },
  history: { label: "History", icon: History },
  details: { label: "Details", icon: SlidersHorizontal },
};

/** The editor's own tabs down the left edge; choosing the open one again folds its panel away. */
export const EditorRail: React.FC<{
  panels: readonly EditorPanel[];
  open: EditorPanel | null;
  onOpen: (panel: EditorPanel | null) => void;
}> = ({ panels, open, onOpen }) => (
  <nav aria-label="Editor panels" className="flex w-[60px] shrink-0 flex-col items-center gap-2">
    {panels.map((panel) => {
      const { label, icon: Icon } = PANEL_LOOK[panel];
      const active = panel === open;
      return (
        <Tooltip key={panel} content={active ? `Hide ${label.toLowerCase()}` : label} side="right">
          <button
            type="button"
            aria-pressed={active}
            onClick={() => onOpen(active ? null : panel)}
            className={cn(
              "group/tab relative flex w-full flex-col items-center gap-1 py-1 text-[10.5px] leading-none font-medium text-sidebar-foreground/65 outline-none transition-colors hover:text-sidebar-foreground",
              active && "text-sidebar-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-10 items-center justify-center rounded-lg transition-colors group-hover/tab:bg-sidebar-accent group-focus-visible/tab:ring-2 group-focus-visible/tab:ring-ring",
                active && "bg-accent text-accent-foreground group-hover/tab:bg-accent",
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
            </span>
            {label}
          </button>
        </Tooltip>
      );
    })}
  </nav>
);
