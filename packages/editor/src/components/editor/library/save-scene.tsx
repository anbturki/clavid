import { Checkbox } from "@anbase/components";
import type { ClipOf, Timeline } from "clavid-engine/timeline";
import { useId, useState } from "react";
import { fileName } from "@/lib/file-name";
import { SLOT_KIND, type SlotChoice, slotChoices } from "@/lib/scene-slots";
import { useLibraryChanges } from "@/lib/use-library";
import { SaveForm } from "./save-form";

const Now: React.FC<{ choice: SlotChoice; timeline: Timeline }> = ({ choice, timeline }) => {
  const { kind, now } = choice;
  if (kind === SLOT_KIND.colour)
    return (
      <span
        aria-hidden
        className="size-3.5 shrink-0 rounded-sm ring-1 ring-border"
        style={{ background: now }}
      />
    );
  const src = kind === SLOT_KIND.picture ? timeline.assets[now]?.src : undefined;
  const shown = src === undefined ? now : fileName(src);
  return <span className="min-w-0 truncate text-muted-foreground">{shown}</span>;
};

/** Saves a scene to use again, asking which of its words, pictures and colours change each time. */
export const SaveScene: React.FC<{
  video: string;
  timeline: Timeline;
  clip: ClipOf<"composition">;
  start: string;
  onDone: () => void;
}> = ({ video, timeline, clip, start, onDone }) => {
  const { saveScene } = useLibraryChanges();
  const choices = slotChoices(clip);
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () =>
      new Set(choices.filter((c) => c.kind !== SLOT_KIND.colour).map((choice) => choice.slot.name)),
  );
  const id = useId();
  const toggle = (name: string, on: boolean) => {
    const next = new Set(picked);
    if (on) next.add(name);
    else next.delete(name);
    setPicked(next);
  };
  return (
    <SaveForm
      start={start}
      error={saveScene.error}
      busy={saveScene.isPending}
      onSave={(name) => {
        const slots = choices.map(({ slot }) => slot).filter((slot) => picked.has(slot.name));
        saveScene.mutate({ video, clipId: clip.id, name, slots }, { onSuccess: onDone });
      }}
    >
      {choices.length > 0 && (
        <fieldset className="flex min-h-0 flex-col gap-2">
          <legend className="pb-2 text-sm font-medium">What changes each time you use it?</legend>
          <ul className="flex min-h-0 flex-col gap-2 overflow-auto">
            {choices.map((choice) => {
              const { name, label } = choice.slot;
              return (
                <li key={name} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    id={`${id}-${name}`}
                    checked={picked.has(name)}
                    onCheckedChange={(on) => toggle(name, on === true)}
                  />
                  <label htmlFor={`${id}-${name}`} className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0">{label}</span>
                    <Now choice={choice} timeline={timeline} />
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
    </SaveForm>
  );
};
