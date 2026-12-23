import { Button } from "@anbase/components";
import {
  Captions,
  Circle,
  Heading,
  LoaderCircle,
  type LucideIcon,
  Music,
  PaintBucket,
  Square,
  Type,
  Upload,
} from "lucide-react";
import { useRef } from "react";
import { api, type MediaFile } from "@/lib/api";
import { fileName } from "@/lib/file-name";
import { startMediaDrag } from "@/lib/media-drag";
import { PIECE_LABELS, PIECES, type Piece } from "@/lib/new-clips";
import type { Adding } from "@/lib/use-adding";
import { useMedia } from "@/lib/use-media";

const ACCEPTED = "image/*,video/*,audio/*,.mkv,.srt,.vtt";
const A_MOMENT_IN = "#t=0.1";

const PIECE_ICONS: Record<Piece, LucideIcon> = {
  title: Heading,
  text: Type,
  rectangle: Square,
  circle: Circle,
  background: PaintBucket,
  captions: Captions,
};

const length = (seconds: number) => {
  const whole = Math.max(1, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

const Thumbnail: React.FC<{ file: MediaFile }> = ({ file }) => {
  const url = api.mediaUrl(file.src);
  switch (file.kind) {
    case "image":
      return <img src={url} alt="" loading="lazy" className="size-full object-cover" />;
    case "video":
      return (
        <video
          src={`${url}${A_MOMENT_IN}`}
          preload="metadata"
          muted
          className="size-full object-cover"
        />
      );
    case "audio":
      return <Music className="size-5 text-(--clip-sound)" />;
    case "captions":
      return <Captions className="size-5 text-(--clip-caption)" />;
  }
};

const FileTile: React.FC<{ file: MediaFile; onAdd: () => void }> = ({ file, onAdd }) => {
  const name = fileName(file.src);
  return (
    <button
      type="button"
      draggable={!file.problem}
      disabled={file.problem !== undefined}
      title={file.problem ? `${name}: ${file.problem}` : `Add ${name}`}
      aria-label={`Add ${name}`}
      onDragStart={(event) => startMediaDrag(event.dataTransfer, file)}
      onClick={onAdd}
      className="flex min-w-0 cursor-pointer flex-col gap-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-40"
    >
      <span
        aria-hidden
        className="pointer-events-none relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md bg-muted"
      >
        <Thumbnail file={file} />
        {file.seconds !== undefined && file.kind !== "image" && (
          <span className="absolute right-1 bottom-1 rounded bg-black/65 px-1 text-[10px] text-white tabular-nums">
            {length(file.seconds)}
          </span>
        )}
      </span>
      <span className="truncate text-xs text-muted-foreground">{name}</span>
    </button>
  );
};

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
    {children}
  </p>
);

const Files: React.FC<{ adding: Adding }> = ({ adding }) => {
  const media = useMedia();
  if (media.isPending) return <Note>Looking for your files…</Note>;
  if (media.isError) return <Note>Your files could not be listed. Reload the page.</Note>;
  if (media.data.length === 0)
    return <Note>Drop pictures, clips, sound or caption files anywhere in the editor.</Note>;
  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-3 px-3 pb-3">
      {media.data.map((file) => (
        <FileTile key={file.src} file={file} onAdd={() => void adding.files([file])} />
      ))}
    </div>
  );
};

/** Everything a person can add at the playhead: words, shapes, captions and the folder's files. */
export const AddPanel: React.FC<{ adding: Adding }> = ({ adding }) => {
  const picker = useRef<HTMLInputElement>(null);
  const { uploading } = adding;
  return (
    <div className="flex flex-1 flex-col">
      <div className="grid grid-cols-3 gap-1.5 p-3">
        {PIECES.map((piece) => {
          const Icon = PIECE_ICONS[piece];
          return (
            <Button
              key={piece}
              variant="secondary"
              className="h-auto flex-col gap-1.5 px-1 py-2.5 text-xs font-medium"
              onClick={() => void adding.piece(piece)}
            >
              <Icon />
              {PIECE_LABELS[piece]}
            </Button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 px-3 pt-1 pb-2">
        <h3 className="mr-auto text-xs font-semibold text-foreground/70">Your files</h3>
        <Button
          size="xs"
          variant="secondary"
          disabled={uploading !== undefined}
          onClick={() => picker.current?.click()}
        >
          {uploading ? <LoaderCircle className="animate-spin" /> : <Upload />}
          {uploading ? "Adding…" : "Add files"}
        </Button>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          accept={ACCEPTED}
          aria-label="Files to add"
          onChange={(event) => {
            void adding.upload([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </div>
      <Files adding={adding} />
    </div>
  );
};
