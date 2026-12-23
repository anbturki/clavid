import { type RefObject, useRef } from "react";

type Grab = { x: number; y: number; left: number; top: number };

/** Drag to move a scrolled view, as a hand tool does: the content follows the pointer. */
export const usePan = (scroller: RefObject<HTMLElement | null>) => {
  const grab = useRef<Grab | null>(null);
  const release = () => {
    grab.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const view = scroller.current;
      if (e.button !== 0 || !view) return;
      grab.current = { x: e.clientX, y: e.clientY, left: view.scrollLeft, top: view.scrollTop };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const from = grab.current;
      const view = scroller.current;
      if (!from || !view) return;
      view.scrollLeft = from.left - (e.clientX - from.x);
      view.scrollTop = from.top - (e.clientY - from.y);
    },
    onPointerUp: release,
    onPointerCancel: release,
  };
};
