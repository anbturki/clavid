import { Textarea } from "@anbase/components";
import { type Save, useDraft } from "@/lib/use-draft";

const MOST_ROWS = 6;

/** Words on screen; saved when the person leaves the field, or with Ctrl or Cmd and Enter. */
export const TextField: React.FC<{ label: string; value: string; onCommit: Save<string> }> = ({
  label,
  value,
  onCommit,
}) => {
  const draft = useDraft(value, onCommit);
  return (
    <Textarea
      aria-label={label}
      size="xs"
      value={draft.value}
      rows={Math.min(MOST_ROWS, draft.value.split("\n").length)}
      onChange={(event) => draft.change(event.target.value)}
      onBlur={() => draft.commit()}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) draft.commit();
        if (event.key === "Escape") draft.reset();
      }}
      className="min-h-0 resize-y"
    />
  );
};
