import { Badge } from "@anbase/components";
import { cn } from "@anbase/ui";
import {
  type ClipOf,
  PLATFORM_CATALOGUE,
  type TextUnit,
  type Timeline,
} from "clavid-engine/timeline";
import { TriangleAlert } from "lucide-react";
import { clipLabel } from "@/components/editor/timeline/clip-pill";
import { PAST_PARENT_NOTE } from "@/components/editor/timeline/element-lane";
import { elementRows } from "@/lib/element-rows";
import {
  elementKindLabel,
  elementSettings,
  type ShownSetting,
  type ShownValue,
} from "@/lib/element-values";
import { FIELD, type FieldValue } from "@/lib/setting-field";
import type { Save } from "@/lib/use-draft";
import { type EditVideo, MAX_LABEL } from "@/lib/use-videos";
import { DETAIL_LIST_CLASS, DetailRow, SECONDS_STEP, seconds } from "./detail-row";
import { NumberField } from "./fields/number-field";
import { SettingControl } from "./fields/setting-control";

const Swatches: React.FC<{ colours: readonly string[] }> = ({ colours }) => (
  <span className="flex shrink-0 gap-0.5">
    {colours.map((colour, i) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: the same colour can appear twice in one value
        key={i}
        className="size-3.5 rounded-sm ring-1 ring-border"
        style={{ background: colour }}
      />
    ))}
  </span>
);

const Value: React.FC<{ value: ShownValue }> = ({ value }) => (
  <span className="flex items-center gap-1.5">
    {value.swatches.length > 0 && <Swatches colours={value.swatches} />}
    <span className="line-clamp-3 break-words">{value.text}</span>
  </span>
);

const isWide = ({ field }: ShownSetting) =>
  field?.kind === FIELD.list || (field?.kind === FIELD.paint && typeof field.value !== "string");

const Setting: React.FC<{ setting: ShownSetting; onCommit: Save<FieldValue> }> = ({
  setting,
  onCommit,
}) => (
  <DetailRow label={setting.label} wide={isWide(setting)}>
    {setting.field ? (
      <SettingControl label={setting.label} field={setting.field} onCommit={onCommit} />
    ) : (
      <Value value={setting.value} />
    )}
    {setting.motion && (
      <span className="mt-0.5 block text-xs text-muted-foreground">{setting.motion}</span>
    )}
  </DetailRow>
);

const UNIT_WORDS = {
  word: "Word by word",
  line: "Line by line",
  letter: "Letter by letter",
} as const satisfies Record<TextUnit, string>;

export type ElementDetailsProps = {
  timeline: Timeline;
  clip: ClipOf<"composition">;
  elementId: string;
  /** The layer's keyframes, shown under its settings. */
  animation?: React.ReactNode;
  onEdit: EditVideo;
};

/** One layer of a composition in plain words: what it is, when it plays and every setting it has, to change by hand where that is possible. */
export const ElementDetails: React.FC<ElementDetailsProps> = ({
  timeline,
  clip,
  elementId,
  animation,
  onEdit,
}) => {
  const row = elementRows(clip).find((r) => r.element.id === elementId);
  if (!row)
    return (
      <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
        That layer isn't in this composition any more.
      </p>
    );
  const { element } = row;
  const holder = row.parent?.name ?? clipLabel(clip, timeline);
  const change = (input: Record<string, unknown>, what: string) =>
    onEdit({
      label: `Changed the ${what} of ${element.name}`.slice(0, MAX_LABEL),
      ops: [{ op: "update_element", input: { clipId: clip.id, elementId, ...input } }],
    });
  const groups = elementSettings(element, PLATFORM_CATALOGUE);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <Badge variant="secondary">{elementKindLabel(element)}</Badge>
        <span className="truncate text-sm font-medium">{element.name}</span>
      </div>
      <dl className={cn(DETAIL_LIST_CLASS, "p-3")}>
        <DetailRow label="In">{holder}</DetailRow>
        <DetailRow label="Starts at">{seconds(row.start, timeline.fps)}</DetailRow>
        <DetailRow label={`After ${holder} starts`}>
          <NumberField
            label={`Seconds after ${holder} starts`}
            value={(element.start ?? 0) / timeline.fps}
            suffix="s"
            min={0}
            step={SECONDS_STEP}
            onCommit={(value) => change({ start: Math.round(value * timeline.fps) }, "start")}
          />
        </DetailRow>
        <DetailRow label="Length">
          <NumberField
            label="Length in seconds"
            value={row.duration / timeline.fps}
            suffix="s"
            min={1 / timeline.fps}
            step={SECONDS_STEP}
            onCommit={(value) =>
              change({ duration: Math.max(1, Math.round(value * timeline.fps)) }, "length")
            }
          />
        </DetailRow>
        {element.units && <DetailRow label="Moves">{UNIT_WORDS[element.units.by]}</DetailRow>}
      </dl>
      {row.pastParent && (
        <p className="mx-3 mb-3 flex items-start gap-2 rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-300">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {PAST_PARENT_NOTE}
        </p>
      )}
      {groups.length === 0 && (
        <p className="border-t p-3 text-sm text-muted-foreground">No settings of its own.</p>
      )}
      {groups.map((group) => (
        <section key={group.label} className="flex flex-col gap-2 border-t p-3">
          <h3 className="text-xs font-semibold text-foreground/70">{group.label}</h3>
          <dl className={DETAIL_LIST_CLASS}>
            {group.settings.map((setting) => (
              <Setting
                key={setting.name}
                setting={setting}
                onCommit={(value) =>
                  change({ props: { [setting.name]: value } }, setting.label.toLowerCase())
                }
              />
            ))}
          </dl>
        </section>
      ))}
      {animation}
    </div>
  );
};
