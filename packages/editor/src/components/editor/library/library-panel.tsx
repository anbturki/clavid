import { Button } from "@anbase/components";
import {
  CLIP_KIND,
  COLOR_TOKENS,
  isColor,
  STYLE_ASSET_KIND,
  type Timeline,
} from "clavid-engine/timeline";
import { Save } from "lucide-react";
import { OPEN, openAddress } from "@/lib/address";
import type { SavedLook, SavedScene } from "@/lib/api";
import type { TimelineSelection } from "@/lib/element-rows";
import {
  LAYER_STYLES,
  layerStyleOp,
  type PickedLayer,
  pickedLayer,
  styleName,
  suits,
  themeTokens,
  videoLookOp,
} from "@/lib/layer-styles";
import { useLibrary, useLibraryChanges } from "@/lib/use-library";
import { type EditVideo, MAX_LABEL } from "@/lib/use-videos";
import { Hint, SavedRow, Section } from "./section";
import { VideoLook } from "./video-look";

const Swatches: React.FC<{ look: SavedLook }> = ({ look }) => {
  const tokens = themeTokens(look) ?? {};
  const colours = COLOR_TOKENS.flatMap((token) => (isColor(tokens[token]) ? [tokens[token]] : []));
  return (
    <span aria-hidden className="flex shrink-0 overflow-hidden rounded-sm">
      {colours.map((colour, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same colour can appear twice in one look
        <span key={i} className="size-3.5" style={{ background: colour }} />
      ))}
    </span>
  );
};

const SaveButton: React.FC<{ label: string; disabled?: boolean; onClick: () => void }> = ({
  label,
  disabled,
  onClick,
}) => (
  <Button size="xs" variant="secondary" aria-label={label} disabled={disabled} onClick={onClick}>
    <Save />
    Save
  </Button>
);

const Scenes: React.FC<{
  scenes: readonly SavedScene[];
  pickedScene: string | undefined;
  onUse: (scene: SavedScene) => void;
  onDelete: (scene: SavedScene) => void;
}> = ({ scenes, pickedScene, onUse, onDelete }) => (
  <Section
    title="Saved scenes"
    action={
      <SaveButton
        label="Save the picked scene"
        disabled={pickedScene === undefined}
        onClick={() => openAddress({ "save-scene": pickedScene })}
      />
    }
  >
    {scenes.length === 0 && (
      <Hint>Pick a scene on the timeline, then save it to use again in any video.</Hint>
    )}
    <ul className="flex flex-col gap-0.5">
      {scenes.map((scene) => (
        <SavedRow
          key={scene.id}
          name={scene.name}
          label={`Add ${scene.name}`}
          detail={null}
          onUse={() => onUse(scene)}
          onDelete={() => onDelete(scene)}
        />
      ))}
    </ul>
  </Section>
);

const LayerStyles: React.FC<{
  looks: readonly SavedLook[];
  layer: PickedLayer | undefined;
  onUse: (look: SavedLook, layer: PickedLayer) => void;
}> = ({ looks, layer, onUse }) => {
  if (!layer)
    return (
      <Section title="Animations and effects">
        <Hint>Pick a layer to see what it can do.</Hint>
      </Section>
    );
  const fitting = looks.filter((look) => suits(look, layer));
  return LAYER_STYLES.map(({ kind, title }) => {
    const shown = fitting.filter((look) => look.kind === kind);
    if (shown.length === 0) return null;
    return (
      <Section key={kind} title={title}>
        <div className="flex flex-wrap gap-1.5">
          {shown.map((look) => (
            <Button key={look.id} size="xs" variant="secondary" onClick={() => onUse(look, layer)}>
              {styleName(look)}
            </Button>
          ))}
        </div>
      </Section>
    );
  });
};

/** What can be used again: the video's look, saved looks and scenes, and ready-made animations. */
export const LibraryPanel: React.FC<{
  timeline: Timeline;
  selection: TimelineSelection | undefined;
  onEdit: EditVideo;
  onUseScene: (scene: SavedScene) => void;
}> = ({ timeline, selection, onEdit, onUseScene }) => {
  const library = useLibrary();
  const { removeScene, removeLook } = useLibraryChanges();
  const { scenes = [], looks = [], unreadable = [] } = library.data ?? {};
  const videoLooks = looks.filter((look) => look.kind === STYLE_ASSET_KIND.theme);
  const picked = timeline.tracks
    .flatMap((track) => track.clips)
    .find((clip) => clip.id === selection?.clip);
  const apply = (label: string, op: ReturnType<typeof videoLookOp>) =>
    void onEdit({ label: label.slice(0, MAX_LABEL), ops: [op] });

  return (
    <div className="flex flex-1 flex-col gap-2 pb-4">
      {library.isError && (
        <Section title="Library">
          <Hint>Your library could not be opened. Reload the page.</Hint>
        </Section>
      )}
      <Scenes
        scenes={scenes}
        pickedScene={picked?.kind === CLIP_KIND.composition ? picked.id : undefined}
        onUse={onUseScene}
        onDelete={removeScene}
      />
      <LayerStyles
        looks={looks}
        layer={pickedLayer(timeline, selection)}
        onUse={(look, layer) =>
          apply(`Used ${styleName(look)} on ${layer.element.name}`, layerStyleOp(look, layer))
        }
      />
      {videoLooks.length > 0 && (
        <Section title="Saved looks">
          <ul className="flex flex-col gap-0.5">
            {videoLooks.map((look) => (
              <SavedRow
                key={look.id}
                name={look.name}
                label={`Use ${look.name}`}
                detail={<Swatches look={look} />}
                onUse={() => apply(`Used the look ${look.name}`, videoLookOp(look))}
                onDelete={() => removeLook(look)}
              />
            ))}
          </ul>
        </Section>
      )}
      <Section
        title="This video's look"
        action={
          <SaveButton label="Save this look" onClick={() => openAddress({ "save-look": OPEN })} />
        }
      >
        <VideoLook onEdit={onEdit} />
      </Section>
      {unreadable.length > 0 && (
        <Section title="Can't be used">
          {unreadable.map(({ id, problem }) => (
            <Hint key={`${id}: ${problem}`}>
              {id}: {problem}
            </Hint>
          ))}
        </Section>
      )}
    </div>
  );
};
