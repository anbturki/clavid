import { Button } from "@anbase/components";
import { useState } from "react";
import type { MediaFile, SavedScene } from "@/lib/api";
import { fileName } from "@/lib/file-name";
import { type Filled, isPictureSlot, slotSetting } from "@/lib/scene-slots";
import { settingField } from "@/lib/setting-field";
import { useMedia } from "@/lib/use-media";
import { ChoiceField } from "../workspace/fields/choice-field";
import { SettingControl } from "../workspace/fields/setting-control";

const SAME = "same";
const PICTURE_KINDS: readonly MediaFile["kind"][] = ["image", "video"];

const PictureChoice: React.FC<{
  label: string;
  picked: MediaFile | undefined;
  onPick: (file: MediaFile | undefined) => void;
}> = ({ label, picked, onPick }) => {
  const media = useMedia();
  const files = (media.data ?? []).filter(
    (file) => PICTURE_KINDS.includes(file.kind) && !file.problem,
  );
  return (
    <ChoiceField
      label={label}
      value={picked?.src ?? SAME}
      choices={[
        { value: SAME, label: "The one in the scene" },
        ...files.map(({ src }) => ({ value: src, label: fileName(src) })),
      ]}
      onCommit={async (src) => onPick(files.find((file) => file.src === src))}
    />
  );
};

/** Fills in what changes in a saved scene, then adds it at the playhead. */
export const UseScene: React.FC<{ scene: SavedScene; onAdd: (filled: Filled) => void }> = ({
  scene,
  onAdd,
}) => {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [files, setFiles] = useState<Record<string, MediaFile>>({});
  const pick = (slot: string, file: MediaFile | undefined) => {
    const { [slot]: _before, ...others } = files;
    setFiles(file ? { ...others, [slot]: file } : others);
  };
  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex min-h-0 flex-col gap-3 overflow-auto p-1">
        {scene.slots.map((slot) => {
          const label = slot.label ?? slot.name;
          const setting = slotSetting(scene, slot);
          const field = setting && settingField(values[slot.name] ?? setting.value, setting.def);
          return (
            <div key={slot.name} className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{label}</span>
              {isPictureSlot(slot) && (
                <PictureChoice
                  label={label}
                  picked={files[slot.name]}
                  onPick={(file) => pick(slot.name, file)}
                />
              )}
              {field && !isPictureSlot(slot) && (
                <SettingControl
                  label={label}
                  field={field}
                  onCommit={async (value) => setValues((now) => ({ ...now, [slot.name]: value }))}
                />
              )}
            </div>
          );
        })}
      </div>
      <Button className="self-end" onClick={() => onAdd({ values, files })}>
        Add to video
      </Button>
    </div>
  );
};
