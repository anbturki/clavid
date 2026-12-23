import { Film, FolderOpen } from "lucide-react";
import { openAddress, videoAddress } from "@/lib/address";
import type { VideoFile } from "@/lib/api";
import { projectTitle } from "@/lib/glossary";
import { timeAgo } from "@/lib/time-ago";
import { useVideos } from "@/lib/use-videos";
import { userMessage } from "@/lib/user-message";
import { Logo } from "./brand/logo";
import { CenteredMessage } from "./centered-message";

const isPlainClick = (event: React.MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

const VideoRow: React.FC<{ video: VideoFile }> = ({ video }) => (
  <li>
    <a
      href={videoAddress(video.name)}
      onClick={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        openAddress({ video: video.name });
      }}
      className="flex items-center gap-3 rounded-lg px-3 py-3 outline-none transition-colors hover:bg-sidebar-accent focus-visible:bg-sidebar-accent"
    >
      <Film className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {projectTitle(video.name)}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">
        {timeAgo(Date.parse(video.changedAt))}
      </span>
    </a>
  </li>
);

const Videos: React.FC = () => {
  const videos = useVideos();
  if (videos.error)
    return <CenteredMessage tone="error">{userMessage(videos.error)}</CenteredMessage>;
  if (!videos.data) return <CenteredMessage>Looking in your folder…</CenteredMessage>;
  if (videos.data.length === 0)
    return (
      <CenteredMessage icon={FolderOpen} title="No videos here yet">
        Ask your AI agent to make one in this folder, or put a video file in timelines. It shows up
        here by itself.
      </CenteredMessage>
    );
  return (
    <ul className="mx-auto flex w-full max-w-2xl flex-col gap-1 px-4 py-6">
      {videos.data.map((video) => (
        <VideoRow key={video.name} video={video} />
      ))}
    </ul>
  );
};

/** Every video in the folder, the one changed last first. */
export const VideoList: React.FC = () => (
  <>
    <header className="flex h-12 shrink-0 items-center px-4">
      <Logo markClassName="size-6" />
    </header>
    <main className="flex min-h-0 flex-1 flex-col overflow-auto">
      <h1 className="sr-only">Your videos</h1>
      <Videos />
    </main>
  </>
);
