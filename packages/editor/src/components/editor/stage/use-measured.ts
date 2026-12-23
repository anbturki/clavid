import type { Timeline } from "clavid-engine/timeline";
import { useLayoutEffect, useState } from "react";
import type { TimelineSelection } from "@/lib/element-rows";
import { measure, type PictureBox } from "@/lib/picture-box";
import { drawnNode } from "./pick";

const CHANGES: MutationObserverInit = {
  subtree: true,
  childList: true,
  attributes: true,
  characterData: true,
};

/** Where the selected thing is drawn right now; follows every change of the preview, and is undefined while it is not on screen. */
export const useMeasured = (
  page: Document | undefined,
  selected: TimelineSelection | undefined,
  timeline: Timeline,
) => {
  const [box, setBox] = useState<PictureBox>();
  const { clip, element } = selected ?? {};

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new timeline may lock, hide or remove the selected thing.
  useLayoutEffect(() => {
    if (!page || clip === undefined) {
      setBox(undefined);
      return;
    }
    const read = () => {
      const node = drawnNode(page, { clip, element });
      const next = node && measure(node);
      // Measuring adds and removes a dot of its own, which must not count as a change.
      observer.takeRecords();
      setBox((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    const observer = new MutationObserver(read);
    observer.observe(page.body, CHANGES);
    page.fonts.addEventListener("loadingdone", read);
    read();
    return () => {
      observer.disconnect();
      page.fonts.removeEventListener("loadingdone", read);
    };
  }, [page, clip, element, timeline]);

  return box;
};
