import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@anbase/components";
import { EllipsisVertical, Trash2 } from "lucide-react";

export const Section: React.FC<{
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, action, children }) => (
  <section aria-label={title} className="flex flex-col gap-2 px-3 pt-3">
    <div className="flex min-h-6 items-center gap-2">
      <h3 className="mr-auto text-xs font-semibold text-foreground/70">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

export const Hint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-xs text-muted-foreground">{children}</p>
);

/** Something saved: a click uses it, and its menu deletes it. */
export const SavedRow: React.FC<{
  name: string;
  label: string;
  detail: React.ReactNode;
  onUse: () => void;
  onDelete: () => void;
}> = ({ name, label, detail, onUse, onDelete }) => (
  <li className="flex items-center gap-1 rounded-md hover:bg-foreground/5">
    <button
      type="button"
      aria-label={label}
      onClick={onUse}
      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {detail}
    </button>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-xs" variant="ghost" aria-label={`${name} options`}>
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onDelete}>
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </li>
);
