import type { Player } from "./player";

/** The page the engine draws the video in; fills its parent. */
export const PlayerSurfaceView: React.FC<{ surface: Player["surface"]; className?: string }> = ({
  surface,
  className,
}) => <iframe ref={surface} src="/preview" title="Video preview" className={className} />;
