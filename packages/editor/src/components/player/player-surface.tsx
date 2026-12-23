import { PLAYER_SURFACE, type PlayerSurface } from "./player";

/** The element the engine draws the video in; fills its parent. */
export const PlayerSurfaceView: React.FC<{ surface: PlayerSurface; className?: string }> = ({
  surface,
  className,
}) => {
  if (surface.kind === PLAYER_SURFACE.embed)
    return <div ref={surface.ref} role="img" aria-label="Video preview" className={className} />;
  return <iframe ref={surface.ref} src="/preview" title="Video preview" className={className} />;
};
