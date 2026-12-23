import { Button } from "@anbase/components";
import type { ListItem } from "clavid-engine/timeline";
import { Plus, Trash2 } from "lucide-react";
import { FEWEST_ITEMS, ITEM_WORDS, itemParts, newItem, withPart } from "@/lib/list-items";
import { type Save, useDraft } from "@/lib/use-draft";
import { SettingControl } from "./setting-control";

/** Every item of a list with its own fields, to change, add and remove. */
export const ListField: React.FC<{
  label: string;
  item: ListItem;
  value: readonly unknown[];
  onCommit: Save<readonly unknown[]>;
}> = ({ label, item, value, onCommit }) => {
  const list = useDraft(value, onCommit);
  const word = ITEM_WORDS[item];
  const replace = (index: number, next: unknown) =>
    list.commit(list.value.map((each, i) => (i === index ? next : each)));
  return (
    <div className="flex flex-col gap-1.5">
      <ol className="flex flex-col gap-1.5 empty:hidden">
        {list.value.map((each, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: items have no id, and the fields hold only what is being typed
          <li key={index} className="flex items-start gap-1.5 rounded-md bg-muted/50 p-2">
            <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
              {itemParts(item, each).map((part) => (
                <div key={part.key ?? word} className="contents">
                  <span className="text-xs text-muted-foreground">{part.label}</span>
                  <SettingControl
                    label={`${label}, ${word} ${index + 1}: ${part.label.toLowerCase()}`}
                    field={part.field}
                    onCommit={(next) => replace(index, withPart(item, each, part, next))}
                  />
                </div>
              ))}
            </div>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Delete ${word} ${index + 1} of ${label.toLowerCase()}`}
              disabled={list.value.length <= FEWEST_ITEMS[item]}
              onClick={() => void list.commit(list.value.filter((_, i) => i !== index))}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        size="xs"
        variant="secondary"
        onClick={() => void list.commit([...list.value, newItem(item, list.value)])}
      >
        <Plus />
        Add a {word}
      </Button>
    </div>
  );
};
