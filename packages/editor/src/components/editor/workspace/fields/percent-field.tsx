import { Slider } from "@anbase/components";
import { type Save, useDraft } from "@/lib/use-draft";

const STEP = 0.01;

/** 0 to `max` as a slider in percent; saved once, when the person lets go. */
export const PercentField: React.FC<{
  label: string;
  value: number;
  max: number;
  onCommit: Save<number>;
}> = ({ label, value, max, onCommit }) => {
  const draft = useDraft(value, onCommit);
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <Slider
        className="flex-1"
        min={0}
        max={max}
        step={STEP}
        value={[draft.value]}
        onValueChange={([next]) => draft.change(next)}
        onValueCommit={([next]) => draft.commit(next)}
        thumbLabels={label}
      />
      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {Math.round(draft.value * 100)}%
      </span>
    </span>
  );
};
