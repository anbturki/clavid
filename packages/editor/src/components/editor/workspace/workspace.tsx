import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@anbase/components/resizable";
import { useDefaultLayout } from "react-resizable-panels";
import { layoutStorage } from "@/lib/layout-storage";

const PANEL = {
  left: "left",
  viewer: "viewer",
  inspector: "inspector",
  top: "top",
  timeline: "timeline",
} as const;

/** The space between cards doubles as the drag handle; a thin line shows while it is held or hovered. */
const GUTTER =
  "w-1.5 bg-transparent aria-[orientation=horizontal]:h-1.5 after:rounded-full after:transition-colors hover:after:bg-primary/40 data-[separator=active]:after:bg-primary/70";

/** The timeline's starting share of the height, in percent. */
const TIMELINE_SHARE = "36";

const CARD =
  "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-(--card-edge) bg-background";

export type WorkspaceProps = {
  rail: React.ReactNode;
  /** The panel the rail opened, or undefined when it is folded away. */
  left?: React.ReactNode;
  viewer: React.ReactNode;
  /** Its own column on wide screens; on narrow ones the details live in the rail instead. */
  inspector?: React.ReactNode;
  timeline: React.ReactNode;
};

const present = (ids: readonly (string | false)[]) =>
  ids.filter((id): id is string => id !== false);

const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className={CARD}>{children}</div>
);

/** The editor: the rail on the frame, then cards with even gutters (panel, preview, details) over a full-width timeline. */
export const Workspace: React.FC<WorkspaceProps> = ({
  rail,
  left,
  viewer,
  inspector,
  timeline,
}) => {
  const columns = present([
    Boolean(left) && PANEL.left,
    PANEL.viewer,
    Boolean(inspector) && PANEL.inspector,
  ]);
  const horizontal = useDefaultLayout({
    id: `editor-columns-${columns.join("-")}`,
    panelIds: columns,
    storage: layoutStorage,
  });
  const vertical = useDefaultLayout({
    id: "editor-rows",
    panelIds: [PANEL.top, PANEL.timeline],
    storage: layoutStorage,
  });

  return (
    <div className="flex min-h-0 flex-1 pr-1.5 pb-1.5">
      {rail}
      <ResizablePanelGroup
        orientation="vertical"
        className="min-w-0 flex-1"
        defaultLayout={vertical.defaultLayout}
        onLayoutChanged={vertical.onLayoutChanged}
      >
        <ResizablePanel id={PANEL.top} minSize={280} className="flex min-h-0">
          <ResizablePanelGroup
            orientation="horizontal"
            className="min-w-0 flex-1"
            defaultLayout={horizontal.defaultLayout}
            onLayoutChanged={horizontal.onLayoutChanged}
          >
            {left && (
              <>
                <ResizablePanel id={PANEL.left} defaultSize="20" minSize={240} className="flex">
                  <Card>{left}</Card>
                </ResizablePanel>
                <ResizableHandle className={GUTTER} />
              </>
            )}
            <ResizablePanel id={PANEL.viewer} minSize={380} className="flex">
              <Card>{viewer}</Card>
            </ResizablePanel>
            {inspector && (
              <>
                <ResizableHandle className={GUTTER} />
                <ResizablePanel
                  id={PANEL.inspector}
                  defaultSize="22"
                  minSize={260}
                  className="flex"
                >
                  <Card>{inspector}</Card>
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        </ResizablePanel>
        <ResizableHandle className={GUTTER} />
        <ResizablePanel
          id={PANEL.timeline}
          defaultSize={TIMELINE_SHARE}
          minSize={180}
          className="flex"
        >
          <Card>{timeline}</Card>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
};
