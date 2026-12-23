import { Button } from "@anbase/components";
import {
  type Clip,
  LOOP_MODE,
  LOOP_MODES,
  type OpCall,
  type Timeline,
} from "clavid-engine/timeline";
import { Plus, Trash2 } from "lucide-react";
import { easingChoices, isPickable } from "@/lib/easing-choices";
import {
  easingAfter,
  keyRoom,
  moveKey,
  removeKey,
  setEasing,
  setKeyAt,
  setLoop,
} from "@/lib/keyframe-edits";
import { AFTER_LAST } from "@/lib/keyframe-labels";
import { KEYFRAME_SOURCE, type KeyframeTrack } from "@/lib/keyframes";
import { trackField } from "@/lib/track-field";
import { SECONDS_STEP } from "./detail-row";
import { ChoiceField } from "./fields/choice-field";
import { NumberField } from "./fields/number-field";
import { SettingControl } from "./fields/setting-control";

const LOOP_CHOICES = LOOP_MODES.map((value) => ({ value, label: AFTER_LAST[value] }));

export type SaveTrack = (did: string, op: OpCall | undefined) => Promise<void>;

type KeyEditorProps = {
  timeline: Timeline;
  clip: Clip;
  track: KeyframeTrack;
  label: string;
  onSeek: (frame: number) => void;
  onSave: SaveTrack;
};

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="contents">
    <span className="text-xs text-muted-foreground">{label}</span>
    {children}
  </div>
);

/** What happens after this key: how the value moves to the next one, or whether it repeats after the last. */
const After: React.FC<KeyEditorProps & { index: number }> = ({
  clip,
  track,
  label,
  index,
  onSave,
}) => {
  if (index < track.keys.length - 1) {
    const { value, choices } = easingChoices(track.source, easingAfter(track, index));
    return (
      <Row label="Then moves">
        <ChoiceField
          label={`${label}, how it moves on`}
          value={value}
          choices={choices}
          onCommit={async (easing) => {
            if (isPickable(easing))
              await onSave("Changed how it moves:", setEasing(track, clip, index, easing));
          }}
        />
      </Row>
    );
  }
  if (track.source === KEYFRAME_SOURCE.clip || index === 0) return null;
  return (
    <Row label="At the end">
      <ChoiceField
        label={`${label}, at the end`}
        value={track.loop ?? LOOP_MODE.none}
        choices={LOOP_CHOICES}
        onCommit={async (picked) => {
          const loop = LOOP_MODES.find((mode) => mode === picked);
          if (loop) await onSave("Changed the end of", setLoop(track, clip, loop));
        }}
      />
    </Row>
  );
};

const KeyFields: React.FC<KeyEditorProps & { index: number; frame: number }> = (props) => {
  const { timeline, clip, track, label, index, frame, onSeek, onSave } = props;
  const { fps } = timeline;
  const room = keyRoom(track, index, clip.start + clip.duration);
  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
        <Row label="At">
          <NumberField
            label={`${label}, time of this keyframe`}
            value={frame / fps}
            suffix="s"
            min={room.min / fps}
            max={room.max / fps}
            step={SECONDS_STEP}
            onCommit={async (value) => {
              const to = Math.min(room.max, Math.max(room.min, Math.round(value * fps)));
              if (to === frame) return;
              await onSave("Moved a keyframe of", moveKey(track, clip, index, to));
              onSeek(to);
            }}
          />
        </Row>
        <After {...props} />
      </div>
      <Button
        size="xs"
        variant="secondary"
        onClick={() =>
          void onSave("Deleted a keyframe of", removeKey(track, clip, index, timeline))
        }
      >
        <Trash2 />
        Delete this keyframe
      </Button>
    </>
  );
};

/** Changes a moving setting at the playhead: its value there, and the keyframe when there is one. */
export const KeyEditor: React.FC<KeyEditorProps & { frame: number; value: unknown }> = (props) => {
  const { clip, track, label, frame, value, onSave } = props;
  const field = trackField(track, clip, value);
  const index = track.keys.findIndex((key) => key.frame === frame);
  const inside = frame >= track.origin && frame <= clip.start + clip.duration;
  const set = (next: unknown) =>
    onSave(index >= 0 ? "Changed" : "Added a keyframe to", setKeyAt(track, clip, frame, next));
  if (!inside)
    return (
      <p className="text-xs text-muted-foreground">Move the playhead over the clip to change it.</p>
    );
  return (
    <div className="flex flex-col gap-2">
      {field && <SettingControl label={`${label} here`} field={field} onCommit={set} />}
      {index >= 0 ? (
        <KeyFields key={index} {...props} index={index} />
      ) : (
        <Button size="xs" variant="secondary" onClick={() => void set(value)}>
          <Plus />
          Add a keyframe here
        </Button>
      )}
    </div>
  );
};
