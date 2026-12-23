import { Input } from "@anbase/components";
import { type Save, useDraft } from "@/lib/use-draft";

const DECIMALS = 3;
const shown = (value: number) => String(Number(value.toFixed(DECIMALS)));

export type NumberFieldProps = {
  label: string;
  value: number;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  onCommit: Save<number>;
};

/** A number that is saved on Enter or when the person leaves the field; Escape puts the old value back. */
export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  suffix,
  min,
  max,
  step = 1,
  onCommit,
}) => {
  const draft = useDraft(shown(value), async (text) => {
    const typed = Number.parseFloat(text);
    if (Number.isFinite(typed))
      await onCommit(Math.min(max ?? typed, Math.max(min ?? typed, typed)));
  });

  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      <Input
        type="number"
        size="xs"
        aria-label={label}
        value={draft.value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={() => draft.commit()}
        onKeyDown={(event) => {
          if (event.key === "Enter") draft.commit();
          if (event.key === "Escape") draft.reset();
        }}
        className="min-w-0 flex-1 tabular-nums"
      />
      {suffix && <span className="shrink-0 text-xs text-muted-foreground">{suffix}</span>}
    </span>
  );
};
