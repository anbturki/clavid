import { ToggleGroup, ToggleGroupItem } from "@anbase/components";
import { cn } from "@anbase/ui";

export type SegmentOption<T extends string> = { value: T; label: string; disabled?: boolean };

/** A row of mutually exclusive choices, one always on; `label` names the group for screen readers. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const picked = options.find((option) => option.value === next);
        if (picked) onChange(picked.value);
      }}
      className={cn("flex w-full rounded-md bg-muted p-0.5", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className="h-7 flex-1 rounded-[5px] px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40 data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
