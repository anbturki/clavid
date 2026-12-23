import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@anbase/components";
import { type Choice, FIELD, type FieldValue, type SettingField } from "@/lib/setting-field";
import { type Save, useDraft } from "@/lib/use-draft";
import { ColourField } from "./colour-field";
import { NumberField } from "./number-field";
import { PercentField } from "./percent-field";
import { TextField } from "./text-field";

const ChoiceField: React.FC<{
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

const PERCENT = 100;
type Point = { x: number; y: number };

const PointField: React.FC<{
  label: string;
  value: Point;
  percent: boolean;
  onCommit: Save<Point>;
}> = ({ label, value, percent, onCommit }) => {
  const point = useDraft(value, onCommit);
  const scale = percent ? PERCENT : 1;
  const suffix = percent ? "%" : undefined;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <NumberField
        label={`${label}, across`}
        value={point.value.x * scale}
        suffix={suffix}
        onCommit={(x) => point.commit({ ...point.value, x: x / scale })}
      />
      <NumberField
        label={`${label}, down`}
        value={point.value.y * scale}
        suffix={suffix}
        onCommit={(y) => point.commit({ ...point.value, y: y / scale })}
      />
    </span>
  );
};

/** The control that fits a setting's kind of value; each change is saved as one step that can be undone. */
export const SettingControl: React.FC<{
  label: string;
  field: SettingField;
  onCommit: Save<FieldValue>;
}> = ({ label, field, onCommit }) => {
  switch (field.kind) {
    case FIELD.number:
      return <NumberField {...field} label={label} onCommit={onCommit} />;
    case FIELD.slider:
      return <PercentField {...field} label={label} onCommit={onCommit} />;
    case FIELD.text:
      return <TextField value={field.value} label={label} onCommit={onCommit} />;
    case FIELD.colour:
      return <ColourField value={field.value} label={label} onCommit={onCommit} />;
    case FIELD.choice:
      return <ChoiceField {...field} label={label} onCommit={onCommit} />;
    case FIELD.toggle:
      return (
        <Switch size="sm" aria-label={label} checked={field.value} onCheckedChange={onCommit} />
      );
    case FIELD.point:
      return <PointField {...field} label={label} onCommit={onCommit} />;
  }
};
