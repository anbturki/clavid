import { Badge } from "@anbase/components";
import {
  CLIP_KIND,
  type Clip,
  type ClipOf,
  type EasingLibrary,
  type Timeline,
} from "clavid-engine/timeline";
import { MousePointerClick } from "lucide-react";
import { clipLabel } from "@/components/editor/timeline/clip-pill";
import { trackRows } from "@/components/editor/timeline/track-rows";
import { SettingsSummary } from "@/components/editor/workspace/settings-summary";
import type { FrameStore } from "@/components/player/frame-store";
import { YOUR_AGENT } from "@/lib/agent-name";
import { type PromptPiece, piecePrompt } from "@/lib/agent-prompt";
import { elementRows, type TimelineSelection } from "@/lib/element-rows";
import { elementKindLabel } from "@/lib/element-values";
import { clipKindLabel, projectTitle, WORDS } from "@/lib/glossary";
import { keyframeTracks, tracksOf } from "@/lib/keyframes";
import type { EditVideo } from "@/lib/use-videos";
import { variableItems } from "@/lib/variable-items";
import { ClipSettings } from "./clip-settings";
import { CopyForAgentButton } from "./copy-for-agent";
import { ElementDetails } from "./element-details";
import { KeyframeTracks } from "./keyframe-tracks";

const CompositionValues: React.FC<{ clip: ClipOf<"composition"> }> = ({ clip }) => {
  const items = variableItems(clip.vars);
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 border-t p-3">
      <h3 className="text-xs font-semibold text-foreground/70">{WORDS.values}</h3>
      <SettingsSummary items={items} />
    </section>
  );
};

const ClipSummary: React.FC<{
  clip: Clip;
  timeline: Timeline;
  trackName: string | undefined;
  animation: React.ReactNode;
  onEdit: EditVideo;
}> = ({ clip, timeline, trackName, animation, onEdit }) => (
  <div className="flex min-h-0 flex-1 flex-col overflow-auto">
    <div className="flex items-center gap-2 border-b px-3 py-2.5">
      <Badge variant="secondary">{clipKindLabel(clip.kind)}</Badge>
      {clip.label && <span className="truncate text-sm font-medium">{clip.label}</span>}
      <span className="ml-auto truncate text-xs text-muted-foreground">{trackName}</span>
    </div>
    <ClipSettings key={clip.id} clip={clip} timeline={timeline} onEdit={onEdit} />
    {animation}
    {clip.kind === CLIP_KIND.composition && <CompositionValues clip={clip} />}
  </div>
);

const pieceOf = (
  clip: Clip,
  timeline: Timeline,
  elementId: string | undefined,
): PromptPiece | undefined => {
  if (clip.kind !== CLIP_KIND.composition || elementId === undefined)
    return { label: clipLabel(clip, timeline), kind: clipKindLabel(clip.kind), clipId: clip.id };
  const row = elementRows(clip).find((r) => r.element.id === elementId);
  if (!row) return undefined;
  const { element } = row;
  return { label: element.name, kind: elementKindLabel(element), clipId: clip.id, elementId };
};

/** What the clicked clip or layer is, with its settings to change by hand; the rest is a copy away from an agent. */
export const ClipDetails: React.FC<{
  name: string;
  timeline: Timeline;
  selection: TimelineSelection | undefined;
  frames: FrameStore;
  easings: EasingLibrary;
  onSeek: (frame: number) => void;
  onEdit: EditVideo;
}> = ({ name, timeline, selection, frames, easings, onSeek, onEdit }) => {
  const clipId = selection?.clip;
  const row = trackRows(timeline).find(({ track }) => track.clips.some((c) => c.id === clipId));
  const clip = row?.track.clips.find((c) => c.id === clipId);
  if (!clip) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
        <MousePointerClick className="size-5" aria-hidden />
        Pick a clip or a layer to see how it is set up.
      </div>
    );
  }
  const tracks = tracksOf(keyframeTracks(clip, easings), {
    clip: clip.id,
    element: selection?.element,
  });
  const animation = (
    <KeyframeTracks
      timeline={timeline}
      clip={clip}
      tracks={tracks}
      frames={frames}
      easings={easings}
      onSeek={onSeek}
      elementId={selection?.element}
      onEdit={onEdit}
    />
  );
  const piece = pieceOf(clip, timeline, selection?.element);
  const details =
    clip.kind === CLIP_KIND.composition && selection?.element ? (
      <ElementDetails
        timeline={timeline}
        clip={clip}
        elementId={selection.element}
        animation={animation}
        onEdit={onEdit}
      />
    ) : (
      <ClipSummary
        clip={clip}
        timeline={timeline}
        trackName={row?.name}
        animation={animation}
        onEdit={onEdit}
      />
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {details}
      {piece && (
        <CopyForAgentButton
          text={piecePrompt({ title: projectTitle(name), name }, piece)}
          agent={YOUR_AGENT}
        />
      )}
    </div>
  );
};
