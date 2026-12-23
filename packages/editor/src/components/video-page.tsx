import { PLATFORM_EASINGS } from "clavid-engine/timeline";
import { useMemo, useState } from "react";
import { closeAddress, OPEN, openAddress, updateAddress, useAddress } from "@/lib/address";
import type { SavedVideo } from "@/lib/api";
import type { TimelineSelection } from "@/lib/element-rows";
import { projectTitle } from "@/lib/glossary";
import { selectionKeyTimes } from "@/lib/keyframes";
import { clearLayouts } from "@/lib/layout-storage";
import { clock } from "@/lib/time-ago";
import { useExpandedClips } from "@/lib/use-expanded-clips";
import { useMediaQuery } from "@/lib/use-media-query";
import { useUndoKeys } from "@/lib/use-shortcuts";
import { useHistory, useVideo, useVideoEdits } from "@/lib/use-videos";
import { fileProblem } from "@/lib/user-message";
import { CenteredMessage } from "./centered-message";
import { ExportDialog } from "./editor/export/export-dialog";
import { LayerOutline } from "./editor/outline/layer-outline";
import { Stage } from "./editor/stage";
import { usePlayback } from "./editor/stage/use-playback";
import { TimelineView } from "./editor/timeline/timeline-view";
import { TopBar } from "./editor/top-bar";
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

const openPanelOf = (panel: string | undefined, panels: readonly EditorPanel[]) => {
  if (panel === FOLDED) return null;
  return panels.find((each) => each === panel) ?? EDITOR_PANEL.layers;
};

const select = (selection: TimelineSelection | undefined) =>
  updateAddress({ clip: selection?.clip, layer: selection?.element });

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
  const player = usePlayer(timeline);
  const compositions = useExpandedClips(name);
  const [exportFrame, setExportFrame] = useState(0);
  const [layoutKey, setLayoutKey] = useState(0);
  const wide = useMediaQuery(WIDE_ENOUGH_FOR_INSPECTOR);
  const previewing = address.preview !== undefined;
  const keyframes = useMemo(
    () => selectionKeyTimes(timeline, selected, PLATFORM_EASINGS),
    [timeline, selected],
  );
  const playback = usePlayback(player, timeline, !previewing, keyframes);

  const canUndo = !edits.busy && (history.data?.steps.length ?? 0) > 0;
  const canRedo = !edits.busy && history.data?.canRedo === true;
  const undo = () => canUndo && edits.undo(revision);
  const redo = () => canRedo && edits.redo(revision);
  useUndoKeys(undo, redo);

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
    layers: (
      <LayerOutline
        timeline={timeline}
        frames={player.frames}
        selected={selected}
        onSelect={select}
        onSeek={player.seek}
      />
    ),
    history: <HistoryList steps={history.data?.steps ?? []} />,
    details,
  };

  return (
    <>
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
          <Stage
            name={name}
            player={player}
            timeline={timeline}
            playback={playback}
            onFullscreen={() => {
              player.pause();
              openAddress({ preview: OPEN });
            }}
          />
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
          />
        }
      />
      <PreviewDialog
        timeline={timeline}
        open={previewing}
        onClose={() => closeAddress({ preview: undefined })}
      />
    </>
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
