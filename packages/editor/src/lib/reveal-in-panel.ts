const CLIPS = /(auto|scroll|hidden)/;

const clippingParentOf = (element: HTMLElement): HTMLElement | null => {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (CLIPS.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
};

/** Scrolls only the nearest panel that clips its content so `element` shows; unlike scrollIntoView, the page and any outer panel stay put. */
export const revealInPanel = (element: HTMLElement) => {
  const panel = clippingParentOf(element);
  if (!panel) return;
  const box = element.getBoundingClientRect();
  const view = panel.getBoundingClientRect();
  if (box.top < view.top) panel.scrollTop -= view.top - box.top;
  else if (box.bottom > view.bottom) panel.scrollTop += box.bottom - view.bottom;
};
