import { TooltipProvider } from "@anbase/components";
import { Toaster } from "@anbase/components/toast";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { VideoList } from "./components/video-list";
import { VideoPage } from "./components/video-page";
import { useAddress } from "./lib/address";
import { useThemeClass } from "./lib/use-theme-class";
import { useLiveVideos } from "./lib/use-videos";

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const Screen: React.FC = () => {
  const { video } = useAddress();
  useLiveVideos();
  if (video === undefined) return <VideoList />;
  return <VideoPage key={video} name={video} />;
};

export const App: React.FC = () => {
  const theme = useThemeClass();
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <div className="flex h-full flex-col">
          <Screen />
        </div>
        <Toaster theme={theme} />
      </TooltipProvider>
    </QueryClientProvider>
  );
};
