import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@anbase/components";
import { Copy, EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import { openAddress } from "@/lib/address";
import { projectTitle } from "@/lib/glossary";
import { useVideoFiles } from "@/lib/use-video-files";

/** Rename, copy or delete one video. */
export const VideoMenu: React.FC<{ name: string }> = ({ name }) => {
  const { copy, remove } = useVideoFiles();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`${projectTitle(name)} options`}>
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => openAddress({ rename: name })}>
          <Pencil />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => copy(name)}>
          <Copy />
          Make a copy
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => remove(name)}>
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
