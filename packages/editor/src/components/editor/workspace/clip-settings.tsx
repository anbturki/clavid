import { cn } from "@anbase/ui";
import { CLIP_KIND, type Clip, isColor, type OpCall, type Timeline } from "clavid-engine/timeline";
import { clipLabel } from "@/components/editor/timeline/clip-pill";
import { elementRows } from "@/lib/element-rows";
import { type EditVideo, MAX_LABEL } from "@/lib/use-videos";
import { CuesField } from "./cues-field";
import { DETAIL_LIST_CLASS, DetailRow, SECONDS_STEP } from "./detail-row";
import { ColourField } from "./fields/colour-field";
import { NumberField } from "./fields/number-field";
import { PercentField } from "./fields/percent-field";
import { TextField } from "./fields/text-field";

const LOUDEST = 2;
const MOVES = "Changes over time";

/** One clip's place in time and its main settings; what moves over time is shown under Animation instead. */
export const ClipSettings: React.FC<{ clip: Clip; timeline: Timeline; onEdit: EditVideo }> = ({
  clip,
  timeline,
  onEdit,
}) => {
  const { fps } = timeline;
  const title = clipLabel(clip, timeline);
  const saveAll = (what: string, ops: OpCall[]) =>
    onEdit({ label: `Changed the ${what} of ${title}`.slice(0, MAX_LABEL), ops });
  const save = (what: string, op: OpCall) => saveAll(what, [op]);
  const set = (what: string, fields: Record<string, unknown>) =>
    save(what, { op: "update_clip", input: { clipId: clip.id, set: fields } });
  const sounding = clip.kind === CLIP_KIND.video || clip.kind === CLIP_KIND.audio;

  return (
    <>
      <dl className={cn(DETAIL_LIST_CLASS, "p-3")}>
        <DetailRow label="Shows">{title}</DetailRow>
        {clip.kind === CLIP_KIND.text && (
          <DetailRow label="Text">
            <TextField label="Text" value={clip.text} onCommit={(text) => set("text", { text })} />
          </DetailRow>
        )}
        <DetailRow label="Starts at">
          <NumberField
            label="Starts at, in seconds"
            value={clip.start / fps}
            suffix="s"
            min={0}
            step={SECONDS_STEP}
            onCommit={(value) =>
              save("start", {
                op: "move_clip",
                input: { clipId: clip.id, start: Math.round(value * fps) },
              })
            }
          />
        </DetailRow>
        <DetailRow label="Length">
          <NumberField
            label="Length in seconds"
            value={clip.duration / fps}
            suffix="s"
            min={1 / fps}
            step={SECONDS_STEP}
            onCommit={(value) =>
              save("length", {
                op: "set_clip_duration",
                input: { clipId: clip.id, duration: Math.max(1, Math.round(value * fps)) },
              })
            }
          />
        </DetailRow>
        {clip.kind !== CLIP_KIND.audio && (
          <DetailRow label="Opacity">
            {clip.keyframes?.opacity ? (
              MOVES
            ) : (
              <PercentField
                label="Opacity"
                value={clip.opacity ?? 1}
                max={1}
                onCommit={(opacity) => set("opacity", { opacity })}
              />
            )}
          </DetailRow>
        )}
        {sounding && (
          <DetailRow label="Volume">
            {clip.kind === CLIP_KIND.audio && clip.keyframes?.volume ? (
              MOVES
            ) : (
              <PercentField
                label="Volume"
                value={clip.volume ?? 1}
                max={LOUDEST}
                onCommit={(volume) => set("volume", { volume })}
              />
            )}
          </DetailRow>
        )}
        {clip.kind === CLIP_KIND.composition && (
          <DetailRow label="Layers">{elementRows(clip).length}</DetailRow>
        )}
        {clip.kind === CLIP_KIND.solid && (
          <DetailRow label="Colour">
            {isColor(clip.color) ? (
              <ColourField
                label="Colour"
                value={clip.color}
                onCommit={(color) => set("colour", { color })}
              />
            ) : (
              "A gradient"
            )}
          </DetailRow>
        )}
      </dl>
      {clip.kind === CLIP_KIND.subtitle && clip.cues && (
        <CuesField clip={clip} fps={fps} onSave={saveAll} />
      )}
    </>
  );
};
