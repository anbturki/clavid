import {
  DialogContent,
  DialogRoot,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@anbase/components";
import { cn } from "@anbase/ui";
import { EXAMPLES, type ExampleName } from "clavid-mcp/examples";
import { Plus } from "lucide-react";
import { useState } from "react";
import { closeAddress, updateAddress, useAddress } from "@/lib/address";
import { projectTitle } from "@/lib/glossary";
import { useVideoFiles } from "@/lib/use-video-files";
import { EXAMPLES_PATH, VIDEO_SHAPES, type VideoShape } from "../../../server/new-video";
import { NameForm } from "./name-form";

const SHAPE_WORDS = {
  wide: "Wide, 16:9 (YouTube, TV)",
  tall: "Tall, 9:16 (Shorts, Reels, TikTok)",
  square: "Square, 1:1",
  portrait: "Portrait, 4:5 (Instagram)",
} as const satisfies Record<VideoShape, string>;

const NEW_NAME = "My video";

const StartTile: React.FC<{
  title: string;
  about: string;
  cover?: string;
  picked: boolean;
  onPick: () => void;
}> = ({ title, about, cover, picked, onPick }) => (
  <label className="relative flex min-w-0 cursor-pointer flex-col gap-1 rounded-md">
    <input
      type="radio"
      name="start-from"
      aria-label={title}
      checked={picked}
      onChange={onPick}
      className="peer sr-only"
    />
    <span
      aria-hidden
      className="flex aspect-video items-center justify-center overflow-hidden rounded-md bg-muted ring-2 ring-transparent transition-shadow peer-checked:ring-primary peer-focus-visible:ring-ring"
    >
      {cover ? (
        <img src={cover} alt="" loading="lazy" className="size-full object-contain" />
      ) : (
        <Plus className="size-5 text-muted-foreground" />
      )}
    </span>
    <span className="truncate text-xs font-medium">{title}</span>
    <span className="truncate text-xs text-muted-foreground">{about}</span>
  </label>
);

const NewVideo: React.FC = () => {
  const { create } = useVideoFiles();
  const [shape, setShape] = useState<VideoShape>("wide");
  const [example, setExample] = useState<ExampleName>();
  return (
    <NameForm
      start={NEW_NAME}
      action="Create"
      error={create.error}
      busy={create.isPending}
      onSubmit={(name) =>
        create.mutate(example ? { name, example } : { name, shape }, {
          onSuccess: (made) => updateAddress({ new: undefined, video: made.name }),
        })
      }
    >
      <fieldset className="flex min-h-0 flex-col">
        <legend className="pb-2 text-sm font-medium">Start from</legend>
        <div className="grid grid-cols-3 gap-3 p-0.5">
          <StartTile
            title="Blank"
            about="Any shape"
            picked={example === undefined}
            onPick={() => setExample(undefined)}
          />
          {EXAMPLES.map(({ name, title, about }) => (
            <StartTile
              key={name}
              title={title}
              about={about}
              cover={`${EXAMPLES_PATH}/covers/${name}.jpg`}
              picked={example === name}
              onPick={() => setExample(name)}
            />
          ))}
        </div>
      </fieldset>
      <div className={cn("flex flex-col gap-1.5", example !== undefined && "invisible")}>
        <span className="text-sm font-medium">Shape</span>
        <Select
          value={shape}
          onValueChange={(picked) =>
            setShape(VIDEO_SHAPES.find((each) => each === picked) ?? shape)
          }
        >
          <SelectTrigger aria-label="Shape" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {VIDEO_SHAPES.map((each) => (
              <SelectItem key={each} value={each}>
                {SHAPE_WORDS[each]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </NameForm>
  );
};

const RenameVideo: React.FC<{ name: string; onDone: () => void }> = ({ name, onDone }) => {
  const { rename } = useVideoFiles();
  return (
    <NameForm
      start={projectTitle(name)}
      action="Rename"
      error={rename.error}
      busy={rename.isPending}
      onSubmit={(to) => {
        if (to === name) onDone();
        else rename.mutate({ from: name, to }, { onSuccess: onDone });
      }}
    />
  );
};

/** Making a new video and renaming one, opened from the address so Back closes them. */
export const VideoDialogs: React.FC = () => {
  const address = useAddress();
  const close = () => closeAddress({ new: undefined, rename: undefined });
  const renaming = address.rename;
  const open = address.new !== undefined || renaming !== undefined;
  return (
    <DialogRoot open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-h-[90%] overflow-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogTitle>{renaming === undefined ? "New video" : "Rename video"}</DialogTitle>
        {renaming === undefined ? <NewVideo /> : <RenameVideo name={renaming} onDone={close} />}
      </DialogContent>
    </DialogRoot>
  );
};
