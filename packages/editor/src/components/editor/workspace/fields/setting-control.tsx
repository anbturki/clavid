import { Switch } from "@anbase/components";
import { FIELD, type FieldValue, type SettingField } from "@/lib/setting-field";
import { type Save, useDraft } from "@/lib/use-draft";
import { ChoiceField } from "./choice-field";
import { ColourField } from "./colour-field";
import { ListField } from "./list-field";
import { FontField, LookColourField, LookColourMenu } from "./look-fields";
import { NumberField } from "./number-field";
import { PaintField } from "./paint-field";
import { PercentField } from "./percent-field";
import { TextField } from "./text-field";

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
      return (
        <span className="flex min-w-0 items-center gap-1">
          <ColourField value={field.value} label={label} onCommit={onCommit} />
          <LookColourMenu label={label} onPick={onCommit} />
        </span>
      );
    case FIELD.look:
      return <LookColourField value={field.value} label={label} onCommit={onCommit} />;
    case FIELD.font:
      return <FontField value={field.value} label={label} onCommit={onCommit} />;
    case FIELD.choice:
      return <ChoiceField {...field} label={label} onCommit={onCommit} />;
    case FIELD.toggle:
      return (
        <Switch size="sm" aria-label={label} checked={field.value} onCheckedChange={onCommit} />
      );
    case FIELD.point:
      return <PointField {...field} label={label} onCommit={onCommit} />;
    case FIELD.paint:
      return (
        <span className="flex min-w-0 items-end gap-1">
          <PaintField value={field.value} label={label} onCommit={onCommit} />
          <LookColourMenu label={label} onPick={onCommit} />
        </span>
      );
    case FIELD.list:
      return <ListField {...field} label={label} onCommit={onCommit} />;
  }
};
