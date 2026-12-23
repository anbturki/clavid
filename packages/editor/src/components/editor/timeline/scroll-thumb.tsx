import type { ScrollMetrics } from "./use-scroll-metrics";

const MIN_THUMB_PX = 24;

/** A slim vertical scrollbar over the lanes' right edge, below the ruler; shown only when the tracks overflow. */
export const ScrollThumb: React.FC<{
  scroller: HTMLElement | null;
  metrics: ScrollMetrics;
  top: number;
}> = ({ scroller, metrics, top }) => {
  const { clientHeight, scrollHeight, scrollTop } = metrics;
  if (!scroller || scrollHeight <= clientHeight + 1) return null;
  const track = clientHeight - top;
  const thumb = Math.max(MIN_THUMB_PX, (track * clientHeight) / scrollHeight);
  const travel = track - thumb;
  const range = scrollHeight - clientHeight;
  const offset = (scrollTop / range) * travel;

  const grab = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const y = e.clientY;
    const from = scroller.scrollTop;
    const move = (m: PointerEvent) => {
      scroller.scrollTop = from + ((m.clientY - y) / travel) * range;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", () => window.removeEventListener("pointermove", move), {
      once: true,
    });
  };

  return (
    <div
      aria-hidden
      className="group/thumb absolute right-0 z-40 w-2.5"
      style={{ top, height: track }}
    >
      <div
        className="absolute right-0.5 w-1.5 cursor-pointer rounded-full bg-foreground/20 transition-colors group-hover/thumb:bg-foreground/35"
        style={{ top: offset, height: thumb }}
        onPointerDown={grab}
      />
    </div>
  );
};
