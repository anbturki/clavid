import { Button } from "@anbase/components";
import { GRADIENT_KIND, type Gradient, type Paint } from "clavid-engine/timeline";
import { Plus, Trash2 } from "lucide-react";
import { type Save, useDraft } from "@/lib/use-draft";
import { ChoiceField } from "./choice-field";
import { ColourField } from "./colour-field";
import { NumberField } from "./number-field";

const PLAIN = "colour";
const KINDS = [
  { value: PLAIN, label: "One colour" },
  { value: GRADIENT_KIND.linear, label: "Straight gradient" },
  { value: GRADIENT_KIND.radial, label: "Round gradient" },
];
const SECOND_COLOUR = "#1E293B";
const DOWN = 180;
const FEWEST_STOPS = 2;
const PERCENT = 100;

type Stop = Gradient["stops"][number];

const inOrder = (stops: readonly Stop[]) => stops.toSorted((a, b) => a.at - b.at);

const asKind = (paint: Paint, kind: string): Paint => {
  if (typeof paint !== "string") {
    if (kind === PLAIN) return paint.stops[0]?.color ?? SECOND_COLOUR;
    return { ...paint, gradient: kind === GRADIENT_KIND.radial ? "radial" : "linear" };
  }
  if (kind === PLAIN) return paint;
  const stops = [
    { color: paint, at: 0 },
    { color: SECOND_COLOUR, at: 1 },
  ];
  if (kind === GRADIENT_KIND.radial) return { gradient: GRADIENT_KIND.radial, stops };
  return { gradient: GRADIENT_KIND.linear, angle: DOWN, stops };
};

const Stops: React.FC<{
  label: string;
  stops: readonly Stop[];
  onChange: (stops: Stop[]) => Promise<void>;
}> = ({ label, stops, onChange }) => {
  const change = (index: number, part: Partial<Stop>) =>
    onChange(inOrder(stops.map((stop, i) => (i === index ? { ...stop, ...part } : stop))));
  const add = () => {
    const [last, before] = [stops.at(-1), stops.at(-2)];
    if (!last || !before) return;
    void onChange(inOrder([...stops, { color: last.color, at: (last.at + before.at) / 2 }]));
  };
  return (
    <>
      <ol className="flex flex-col gap-1.5">
        {stops.map((stop, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: colours have no id, and the fields hold only what is being typed
          <li key={index} className="flex items-center gap-1.5">
            <ColourField
              label={`${label}, colour ${index + 1}`}
              value={stop.color}
              onCommit={(color) => change(index, { color })}
            />
            <span className="w-16 shrink-0">
              <NumberField
                label={`${label}, place of colour ${index + 1}`}
                value={Math.round(stop.at * PERCENT)}
                suffix="%"
                min={0}
                max={PERCENT}
                onCommit={(at) => change(index, { at: at / PERCENT })}
              />
            </span>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Delete colour ${index + 1} of ${label.toLowerCase()}`}
              disabled={stops.length <= FEWEST_STOPS}
              onClick={() => void onChange(stops.filter((_, i) => i !== index))}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ol>
      <Button size="xs" variant="secondary" onClick={add}>
        <Plus />
        Add a colour
      </Button>
    </>
  );
};

/** One colour, or a gradient with its direction and every colour along it. */
export const PaintField: React.FC<{ label: string; value: Paint; onCommit: Save<Paint> }> = ({
  label,
  value,
  onCommit,
}) => {
  const paint = useDraft<Paint>(value, onCommit);
  const now = paint.value;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <ChoiceField
        label={`${label}, kind`}
        value={typeof now === "string" ? PLAIN : now.gradient}
        choices={KINDS}
        onCommit={(kind) => paint.commit(asKind(now, kind))}
      />
      {typeof now === "string" && (
        <ColourField label={label} value={now} onCommit={(colour) => paint.commit(colour)} />
      )}
      {typeof now !== "string" && now.gradient === GRADIENT_KIND.linear && (
        <NumberField
          label={`${label}, direction`}
          value={now.angle ?? DOWN}
          suffix="°"
          onCommit={(angle) => paint.commit({ ...now, angle })}
        />
      )}
      {typeof now !== "string" && (
        <Stops
          label={label}
          stops={now.stops}
          onChange={(stops) => paint.commit({ ...now, stops })}
        />
      )}
    </div>
  );
};
