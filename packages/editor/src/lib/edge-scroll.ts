const EDGE_PX = 48;
const FASTEST_PX = 18;

/** Keeps scrolling sideways while the pointer is held near either end, faster the closer it is. */
export const edgeScroll = (scroller: HTMLElement, leftInset: number, onScrolled: () => void) => {
  let pointer: number | undefined;
  let next = 0;

  const speed = () => {
    if (pointer === undefined) return 0;
    const box = scroller.getBoundingClientRect();
    const fromLeft = pointer - box.left - leftInset;
    const fromRight = box.right - pointer;
    if (fromRight < EDGE_PX) return FASTEST_PX * Math.min(1, 1 - fromRight / EDGE_PX);
    if (fromLeft < EDGE_PX) return -FASTEST_PX * Math.min(1, 1 - fromLeft / EDGE_PX);
    return 0;
  };
  const tick = () => {
    const before = scroller.scrollLeft;
    scroller.scrollLeft += speed();
    if (scroller.scrollLeft !== before) onScrolled();
    next = requestAnimationFrame(tick);
  };
  next = requestAnimationFrame(tick);

  return {
    follow: (clientX: number) => {
      pointer = clientX;
    },
    stop: () => cancelAnimationFrame(next),
  };
};
