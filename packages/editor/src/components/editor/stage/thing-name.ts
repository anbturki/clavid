import { CLIP_KIND, type Timeline } from "clavid-engine/timeline";
import { clipOf } from "@/lib/clip-moves";
import { elementRows, type TimelineSelection } from "@/lib/element-rows";
import { clipLabel } from "../timeline/clip-pill";

/** What a person calls the clip or layer. */
export const thingName = (timeline: Timeline, { clip: id, element }: TimelineSelection) => {
  const clip = clipOf(timeline, id);
  if (!clip) return id;
  if (clip.kind !== CLIP_KIND.composition) return clipLabel(clip, timeline);
  const row = elementRows(clip).find((each) => each.element.id === element);
  return row?.element.name ?? clipLabel(clip, timeline);
};
