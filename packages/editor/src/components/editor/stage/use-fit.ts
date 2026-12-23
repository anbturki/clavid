import { useEffect, useRef, useState } from "react";

export type Size = { width: number; height: number };

const EMPTY: Size = { width: 0, height: 0 };

export const fitInside = (box: Size, aspect: Size): Size => {
  const scale = Math.min(box.width / aspect.width, box.height / aspect.height);
  if (!Number.isFinite(scale) || scale <= 0) return EMPTY;
  return { width: Math.floor(aspect.width * scale), height: Math.floor(aspect.height * scale) };
};

/** The largest rectangle with `aspect`'s ratio that fits the observed element's content box, `inset` pixels in from each side; `scale` is its size against `aspect`. */
export const useFit = <T extends HTMLElement>(aspect: Size, inset = 0) => {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<Size>(EMPTY);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const room = {
    width: Math.max(0, box.width - inset * 2),
    height: Math.max(0, box.height - inset * 2),
  };
  const size = fitInside(room, aspect);
  const scale = aspect.width > 0 ? size.width / aspect.width : 0;
  return { ref, size, scale };
};
