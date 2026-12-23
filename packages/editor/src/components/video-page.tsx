import { PLATFORM_EASINGS, type Timeline } from "clavid-engine/timeline";
import { useMemo, useState } from "react";
import { closeAddress, OPEN, openAddress, updateAddress, useAddress } from "@/lib/address";
import type { SavedVideo } from "@/lib/api";
import type { TimelineSelection } from "@/lib/element-rows";
import { projectTitle } from "@/lib/glossary";
import { selectionKeyTimes } from "@/lib/keyframes";
import { clearLayouts } from "@/lib/layout-storage";
import { LookProvider, lookOf } from "@/lib/look";
import { type Dropped, useMediaDrop } from "@/lib/media-drag";
import type { Place } from "@/lib/new-clips";
import type { Filled } from "@/lib/scene-slots";
import { clock } from "@/lib/time-ago";
import { useAdding } from "@/lib/use-adding";
import { useClipActions } from "@/lib/use-clip-actions";
import { useExpandedClips } from "@/lib/use-expanded-clips";
import { useMediaQuery } from "@/lib/use-media-query";
import { useClipKeys, useHelpKey, useUndoKeys } from "@/lib/use-shortcuts";
import { useHistory, useVideo, useVideoEdits } from "@/lib/use-videos";
import { fileProblem } from "@/lib/user-message";
import { CenteredMessage } from "./centered-message";
import { ExportDialog } from "./editor/export/export-dialog";
import { LibraryDialogs } from "./editor/library/library-dialogs";
import { LibraryPanel } from "./editor/library/library-panel";
import { LayerOutline } from "./editor/outline/layer-outline";
import { ShortcutsDialog } from "./editor/shortcuts-dialog";
import { Stage } from "./editor/stage";
import { usePlayback } from "./editor/stage/use-playback";
import { ClipTools } from "./editor/timeline/clip-tools";
import { TimelineView } from "./editor/timeline/timeline-view";
import { TopBar } from "./editor/top-bar";
import { AddPanel } from "./editor/workspace/add-panel";
import { ClipDetails } from "./editor/workspace/clip-details";
import {
  EDITOR_PANEL,
  EDITOR_PANELS,
  type EditorPanel,
  EditorRail,
  PANEL_LOOK,
} from "./editor/workspace/editor-rail";
import { HistoryList } from "./editor/workspace/history-list";
import { PanelHeader } from "./editor/workspace/panel-header";
import { Workspace } from "./editor/workspace/workspace";
import { usePlayer } from "./player/use-player";
import { PreviewDialog } from "./preview-dialog";

const WIDE_ENOUGH_FOR_INSPECTOR = "(min-width: 1280px)";
const FOLDED = "none";
const LIBRARY_PARAMS = ["save-scene", "use-scene", "save-look"] as const;
const NOTHING_FILLED: Filled = { values: {}, files: {} };

const openPanelOf = (panel: string | undefined, panels: readonly EditorPanel[]) => {
  if (panel === FOLDED) return null;
  return panels.find((each) => each === panel) ?? EDITOR_PANEL.layers;
};

const select = (selection: TimelineSelection | undefined) =>
  updateAddress({ clip: selection?.clip, layer: selection?.element });

/** Covers the preview while files are dragged over the page: the preview is a page of its own and would swallow them. */
const DropHint: React.FC = () => (
  <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/80 text-sm font-medium">
    Drop here to add at the playhead, or on the timeline
  </div>
);

const Editor: React.FC<{ name: string; video: SavedVideo }> = ({ name, video }) => {
  const { timeline, revision } = video;
  const address = useAddress();
  const { clip, layer } = address;
  const selected = useMemo(
    () => (clip === undefined ? undefined : { clip, element: layer }),
    [clip, layer],
  );
  const history = useHistory(name);
  const edits = useVideoEdits(name);
  const [tried, setTried] = useState<Timeline>();
  const player = usePlayer(tried ?? timeline);
  const look = useMemo(() => lookOf(timeline), [timeline]);
  const compositions = useExpandedClips(name);
  const [exportFrame, setExportFrame] = useState(0);
  const [layoutKey, setLayoutKey] = useState(0);
  const wide = useMediaQuery(WIDE_ENOUGH_FOR_INSPECTOR);
  const previewing = address.preview !== undefined;
  const keyframes = useMemo(
    () => selectionKeyTimes(timeline, selected, PLATFORM_EASINGS),
    [timeline, selected],
  );
  const playback = usePlayback(
    player,
    timeline,
    !previewing && address.keys === undefined,
    keyframes,
  );

  const canUndo = !edits.busy && (history.data?.steps.length ?? 0) > 0;
  const canRedo = !edits.busy && history.data?.canRedo === true;
  const undo = () => canUndo && edits.undo(revision);
  const redo = () => canRedo && edits.redo(revision);
  useUndoKeys(undo, redo);
  const clipActions = useClipActions({
    timeline,
    selected,
    frames: player.frames,
    onEdit: edits.edit,
    onSelect: select,
  });
  const helping = address.keys !== undefined;
  const inLibrary = LIBRARY_PARAMS.some((param) => address[param] !== undefined);
  const editing = !previewing && !helping && !inLibrary && address.export === undefined;
  const showKeys = () => openAddress({ keys: OPEN });
  useHelpKey(showKeys, editing);
  useClipKeys(clipActions, editing);
  const adding = useAdding({
    timeline,
    frames: player.frames,
    onEdit: edits.edit,
    onSelect: select,
  });
  const addDropped = ({ uploads, media }: Dropped, place?: Place) => {
    if (uploads.length > 0) void adding.upload(uploads, place);
    if (media.length > 0) void adding.files(media, place);
  };
  const dropping = useMediaDrop(addDropped, editing);

  const details = (
    <ClipDetails
      name={name}
      timeline={timeline}
      selection={selected}
      frames={player.frames}
      easings={PLATFORM_EASINGS}
      onEdit={edits.edit}
      onSeek={(frame) => {
        player.pause();
        player.seek(frame);
      }}
    />
  );
  const railPanels = EDITOR_PANELS.filter((panel) => !wide || panel !== EDITOR_PANEL.details);
  const shownPanel = openPanelOf(address.panel, railPanels);
  const panelBody: Record<EditorPanel, React.ReactNode> = {
    add: <AddPanel adding={adding} />,
    layers: (
      <LayerOutline
        timeline={timeline}
        frames={player.frames}
        selected={selected}
        onSelect={select}
        onSeek={player.seek}
      />
    ),
    library: (
      <LibraryPanel
        timeline={timeline}
        selection={selected}
        onEdit={edits.edit}
        onUseScene={(scene) => {
          if (scene.slots.length > 0) openAddress({ "use-scene": scene.id });
          else void adding.scene(scene, NOTHING_FILLED);
        }}
      />
    ),
    history: <HistoryList steps={history.data?.steps ?? []} />,
    details,
  };

  return (
    <LookProvider value={look}>
      <TopBar
        name={name}
        length={clock(timeline.durationInFrames, timeline.fps)}
        revision={revision}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onBack={() =>
          openAddress({ video: undefined, clip: undefined, layer: undefined, panel: undefined })
        }
        onResetLayout={() => {
          clearLayouts();
          setLayoutKey((key) => key + 1);
        }}
        onShortcuts={showKeys}
        onExport={() => {
          player.pause();
          setExportFrame(player.frames.get());
          openAddress({ export: OPEN });
        }}
      />
      <ExportDialog
        open={address.export !== undefined}
        onOpenChange={(open) => !open && closeAddress({ export: undefined })}
        name={name}
        timeline={timeline}
        frame={exportFrame}
      />
      <LibraryDialogs
        name={name}
        timeline={timeline}
        onAddScene={(scene, filled) => {
          updateAddress({ "use-scene": undefined });
          void adding.scene(scene, filled);
        }}
      />
      <ShortcutsDialog open={helping} onClose={() => closeAddress({ keys: undefined })} />
      <Workspace
        key={layoutKey}
        rail={
          <EditorRail
            panels={railPanels}
            open={shownPanel}
            onOpen={(panel) => updateAddress({ panel: panel ?? FOLDED })}
          />
        }
        left={
          shownPanel && (
            <>
              <PanelHeader
                title={PANEL_LOOK[shownPanel].label}
                icon={PANEL_LOOK[shownPanel].icon}
              />
              <div className="flex min-h-0 flex-1 flex-col overflow-auto">
                {panelBody[shownPanel]}
              </div>
            </>
          )
        }
        viewer={
          <div className="relative flex min-h-0 min-w-0 flex-1">
            {dropping && <DropHint />}
            <Stage
              name={name}
              player={player}
              timeline={timeline}
              playback={playback}
              picture={{
                timeline: tried ?? timeline,
                selected,
                onSelect: select,
                onEdit: edits.edit,
                onTry: setTried,
              }}
              onFullscreen={() => {
                player.pause();
                openAddress({ preview: OPEN });
              }}
            />
          </div>
        }
        inspector={
          wide && (
            <>
              <PanelHeader title={PANEL_LOOK.details.label} icon={PANEL_LOOK.details.icon} />
              {details}
            </>
          )
        }
        timeline={
          <TimelineView
            timeline={timeline}
            frames={player.frames}
            selected={selected}
            onSelect={select}
            expanded={compositions.expanded}
            onToggleClip={compositions.toggle}
            onSeek={player.seek}
            mix={player.mix}
            onMix={player.updateMix}
            easings={PLATFORM_EASINGS}
            onEdit={edits.edit}
            onDropMedia={addDropped}
            tools={<ClipTools actions={clipActions} frames={player.frames} />}
          />
        }
      />
      <PreviewDialog
        timeline={timeline}
        open={previewing}
        onClose={() => closeAddress({ preview: undefined })}
      />
    </LookProvider>
  );
};

/** One video: the preview, every layer and clip, and its settings; it follows changes made anywhere else. */
export const VideoPage: React.FC<{ name: string }> = ({ name }) => {
  const video = useVideo(name);
  if (video.data) return <Editor name={name} video={video.data} />;
  if (video.error)
    return <CenteredMessage tone="error">{fileProblem(video.error)}</CenteredMessage>;
  return <CenteredMessage>Opening {projectTitle(name)}…</CenteredMessage>;
};
