import { useEffect, useState } from "react";

export type ScrollMetrics = {
  scrollLeft: number;
  scrollTop: number;
  clientWidth: number;
  clientHeight: number;
  scrollHeight: number;
};

const EMPTY: ScrollMetrics = {
  scrollLeft: 0,
  scrollTop: 0,
  clientWidth: 0,
  clientHeight: 0,
  scrollHeight: 0,
};

const read = (element: HTMLElement): ScrollMetrics => ({
  scrollLeft: element.scrollLeft,
  scrollTop: element.scrollTop,
  clientWidth: element.clientWidth,
  clientHeight: element.clientHeight,
  scrollHeight: element.scrollHeight,
});

/** Where a scroller is and how big it is, kept current through scrolls, resizes and content changes. Pass `element` from a callback ref. */
export const useScrollMetrics = (element: HTMLElement | null) => {
  const [metrics, setMetrics] = useState(EMPTY);
  useEffect(() => {
    if (!element) return;
    const update = () => setMetrics(read(element));
    update();
    const resize = new ResizeObserver(update);
    resize.observe(element);
    if (element.firstElementChild) resize.observe(element.firstElementChild);
    element.addEventListener("scroll", update, { passive: true });
    return () => {
      resize.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [element]);
  return metrics;
};
