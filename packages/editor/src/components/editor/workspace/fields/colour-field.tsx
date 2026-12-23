import { Input } from "@anbase/components";
import { isColor } from "clavid-engine/timeline";
import { useEffect, useRef } from "react";
import { solidHex, withSameAlpha } from "@/lib/colours";
import { type Save, useDraft } from "@/lib/use-draft";

/** A colour picked from the swatch or typed; the picker saves once, when it closes. */
export const ColourField: React.FC<{ label: string; value: string; onCommit: Save<string> }> = ({
  label,
  value,
  onCommit,
}) => {
  const draft = useDraft(value, async (colour) => {
    if (isColor(colour)) await onCommit(colour);
  });
  const picker = useRef<HTMLInputElement>(null);
  const commit = useRef(draft.commit);
  commit.current = draft.commit;

  // React's onChange fires on every move inside the picker; the browser's own change event fires once.
  useEffect(() => {
    const input = picker.current;
    if (!input) return;
    const onPicked = () => commit.current(withSameAlpha(input.value, value));
    input.addEventListener("change", onPicked);
    return () => input.removeEventListener("change", onPicked);
  }, [value]);

  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      <input
        ref={picker}
        type="color"
        aria-label={`Pick ${label.toLowerCase()}`}
        value={solidHex(isColor(draft.value) ? draft.value : value)}
        onChange={(event) => draft.change(withSameAlpha(event.target.value, value))}
        className="size-6 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
      />
      <Input
        size="xs"
        aria-label={label}
        value={draft.value}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={() => draft.commit()}
        onKeyDown={(event) => {
          if (event.key === "Enter") draft.commit();
          if (event.key === "Escape") draft.reset();
        }}
        className="min-w-0 flex-1"
      />
    </span>
  );
};
