import { applyOps, type OpCall, type Timeline } from "clavid-engine/timeline";

export type TriedOps = { timeline: Timeline; ops: OpCall[] };

/** What the edit would do, or undefined when the video would refuse it. */
export const tryOps = (timeline: Timeline, ops: OpCall[]): TriedOps | undefined => {
  try {
    return { timeline: applyOps(timeline, ops).timeline, ops };
  } catch {
    return undefined;
  }
};
