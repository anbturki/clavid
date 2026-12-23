import { DialogContent, DialogRoot, DialogTitle } from "@anbase/components";
import { CLIP_KIND, STYLE_ASSET_KIND, type Timeline } from "clavid-engine/timeline";
import { clipLabel } from "@/components/editor/timeline/clip-pill";
import { closeAddress, useAddress } from "@/lib/address";
import type { SavedScene } from "@/lib/api";
import { projectTitle } from "@/lib/glossary";
import { lookTokens, useLook } from "@/lib/look";
import type { Filled } from "@/lib/scene-slots";
import { useLibrary, useLibraryChanges } from "@/lib/use-library";
import { SaveForm } from "./save-form";
import { SaveScene } from "./save-scene";
import { UseScene } from "./use-scene";

const CLOSED = { "save-scene": undefined, "use-scene": undefined, "save-look": undefined };
const close = () => closeAddress(CLOSED);

const SaveLook: React.FC<{ start: string }> = ({ start }) => {
  const { saveLook } = useLibraryChanges();
  const look = useLook();
  return (
    <SaveForm
      start={start}
      error={saveLook.error}
      busy={saveLook.isPending}
      onSave={(name) =>
        saveLook.mutate(
          { kind: STYLE_ASSET_KIND.theme, name, data: { tokens: lookTokens(look) } },
          { onSuccess: close },
        )
      }
    />
  );
};

type Shown = { title: string; body: React.ReactNode };

/** Saving to the library and filling in a saved scene, opened from the address so Back closes them. */
export const LibraryDialogs: React.FC<{
  name: string;
  timeline: Timeline;
  onAddScene: (scene: SavedScene, filled: Filled) => void;
}> = ({ name, timeline, onAddScene }) => {
  const address = useAddress();
  const library = useLibrary();

  const shown = (): Shown | undefined => {
    if (address["save-look"] !== undefined)
      return { title: "Save this look", body: <SaveLook start={`${projectTitle(name)} look`} /> };
    const scene = library.data?.scenes.find((each) => each.id === address["use-scene"]);
    if (scene)
      return {
        title: `Add ${scene.name}`,
        body: <UseScene scene={scene} onAdd={(filled) => onAddScene(scene, filled)} />,
      };
    const clip = timeline.tracks
      .flatMap((track) => track.clips)
      .find((each) => each.id === address["save-scene"]);
    if (clip?.kind !== CLIP_KIND.composition) return undefined;
    const start = clipLabel(clip, timeline);
    return {
      title: "Save scene",
      body: <SaveScene video={name} timeline={timeline} clip={clip} start={start} onDone={close} />,
    };
  };
  const dialog = shown();
  return (
    <DialogRoot open={dialog !== undefined} onOpenChange={(next) => !next && close()}>
      <DialogContent className="flex max-h-[85%] flex-col sm:max-w-md" aria-describedby={undefined}>
        <DialogTitle>{dialog?.title}</DialogTitle>
        {dialog?.body}
      </DialogContent>
    </DialogRoot>
  );
};
