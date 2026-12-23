import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@anbase/components";
import type { Choice } from "@/lib/setting-field";
import type { Save } from "@/lib/use-draft";

/** Picks one of the known values. */
export const ChoiceField: React.FC<{
  label: string;
  value: string;
  choices: readonly Choice[];
  onCommit: Save<string>;
}> = ({ label, value, choices, onCommit }) => (
  <Select value={value} onValueChange={onCommit}>
    <SelectTrigger size="xs" aria-label={label} className="w-full">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {choices.map((choice) => (
        <SelectItem key={choice.value} value={choice.value}>
          {choice.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);
