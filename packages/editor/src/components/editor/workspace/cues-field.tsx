import { Button } from "@anbase/components";
import type { ClipOf, Cue, OpCall } from "clavid-engine/timeline";
import { Plus, Trash2 } from "lucide-react";
import { SECONDS_STEP } from "./detail-row";
import { NumberField } from "./fields/number-field";
import { TextField } from "./fields/text-field";

const NEW_CUE_SECONDS = 2;
const NEW_CUE_TEXT = "New caption";
const SHORTEST = 0.1;

/** The words of a caption clip, line by line, with when each one shows. */
export const CuesField: React.FC<{
  clip: ClipOf<"subtitle">;
  fps: number;
  onSave: (what: string, ops: OpCall[]) => Promise<void>;
}> = ({ clip, fps, onSave }) => {
  const cues = clip.cues ?? [];
  const set = (next: Cue[]): OpCall => ({
    op: "update_clip",
    input: { clipId: clip.id, set: { cues: next.toSorted((a, b) => a.start - b.start) } },
  });
  const change = (index: number, part: Partial<Cue>) => {
    const next = cues.map((cue, i) => (i === index ? { ...cue, ...part } : cue));
    return onSave("captions", [set(next)]);
  };
  const add = () => {
    const start = Math.max(0, ...cues.map((cue) => cue.end));
    const end = start + NEW_CUE_SECONDS;
    const ops = [set([...cues, { start, end, text: NEW_CUE_TEXT }])];
    const duration = Math.ceil(end * fps);
    if (duration > clip.duration)
      ops.push({ op: "set_clip_duration", input: { clipId: clip.id, duration } });
    return onSave("captions", ops);
  };

  return (
    <section className="flex flex-col gap-3 border-t p-3">
      <h3 className="text-xs font-semibold text-foreground/70">Captions</h3>
      <ol className="flex flex-col gap-4">
        {cues.map((cue, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a caption has no id, and the fields hold only what is being typed
          <li key={index} className="flex flex-col gap-1.5">
            <TextField
              label={`Caption ${index + 1}`}
              value={cue.text}
              onCommit={(text) => change(index, { text })}
            />
            <div className="flex items-center gap-1.5">
              <NumberField
                label={`Caption ${index + 1} from, in seconds`}
                value={cue.start}
                min={0}
                max={cue.end - SHORTEST}
                step={SECONDS_STEP}
                onCommit={(start) => change(index, { start })}
              />
              <span className="text-xs text-muted-foreground">to</span>
              <NumberField
                label={`Caption ${index + 1} to, in seconds`}
                value={cue.end}
                suffix="s"
                min={cue.start + SHORTEST}
                step={SECONDS_STEP}
                onCommit={(end) => change(index, { end })}
              />
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={`Delete caption ${index + 1}`}
                disabled={cues.length === 1}
                onClick={() => void onSave("captions", [set(cues.filter((_, i) => i !== index))])}
              >
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button size="xs" variant="secondary" onClick={() => void add()}>
        <Plus />
        Add a caption
      </Button>
    </section>
  );
};
