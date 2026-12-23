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
import { useState } from "react";
import { closeAddress, updateAddress, useAddress } from "@/lib/address";
import { projectTitle } from "@/lib/glossary";
import { useVideoFiles } from "@/lib/use-video-files";
import { VIDEO_SHAPES, type VideoShape } from "../../../server/new-video";
import { NameForm } from "./name-form";

const SHAPE_WORDS = {
  wide: "Wide, 16:9 (YouTube, TV)",
  tall: "Tall, 9:16 (Shorts, Reels, TikTok)",
  square: "Square, 1:1",
  portrait: "Portrait, 4:5 (Instagram)",
} as const satisfies Record<VideoShape, string>;

const NEW_NAME = "My video";

const NewVideo: React.FC = () => {
  const { create } = useVideoFiles();
  const [shape, setShape] = useState<VideoShape>("wide");
  return (
    <NameForm
      start={NEW_NAME}
      action="Create"
      error={create.error}
      busy={create.isPending}
      onSubmit={(name) =>
        create.mutate(
          { name, shape },
          { onSuccess: (made) => updateAddress({ new: undefined, video: made.name }) },
        )
      }
    >
      <div className="flex flex-col gap-1.5">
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
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogTitle>{renaming === undefined ? "New video" : "Rename video"}</DialogTitle>
        {renaming === undefined ? <NewVideo /> : <RenameVideo name={renaming} onDone={close} />}
      </DialogContent>
    </DialogRoot>
  );
};
