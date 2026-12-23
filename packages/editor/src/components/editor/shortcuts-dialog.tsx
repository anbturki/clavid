import { DialogContent, DialogRoot, DialogTitle } from "@anbase/components";

const COMMAND = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "Cmd" : "Ctrl";

type Shortcut = { keys: string; does: string };

const GROUPS: readonly { title: string; shortcuts: readonly Shortcut[] }[] = [
  {
    title: "Playing",
    shortcuts: [
      { keys: "Space", does: "Play or pause" },
      { keys: "Left, Right", does: "One frame back or on" },
      { keys: "Shift + Left, Right", does: "One second back or on" },
      { keys: "Up, Down", does: "Previous or next cut" },
      { keys: "Shift + Up, Down", does: "Previous or next keyframe" },
      { keys: "Home, End", does: "Start or end of the video" },
    ],
  },
  {
    title: "Clips",
    shortcuts: [
      { keys: "S", does: "Split at the playhead" },
      { keys: `${COMMAND} + C, ${COMMAND} + V`, does: "Copy a clip, paste it at the playhead" },
      { keys: `${COMMAND} + D`, does: "Duplicate a clip" },
      { keys: "Delete", does: "Delete a clip or layer" },
      { keys: "Shift + Delete", does: "Delete a clip and close the gap" },
      { keys: "Escape", does: "Stop a drag, or pick nothing" },
      { keys: `${COMMAND} + Z`, does: "Undo" },
      { keys: `Shift + ${COMMAND} + Z`, does: "Redo" },
    ],
  },
  {
    title: "On the picture",
    shortcuts: [
      { keys: "Arrow keys", does: "Move what you clicked by 1 pixel, with Shift by 10" },
      { keys: "Shift while dragging", does: "Move in a straight line, or stretch from a corner" },
      { keys: "Alt while dragging", does: "Turn snapping off" },
    ],
  },
  {
    title: "Timeline",
    shortcuts: [
      { keys: "+, -", does: "Zoom in or out" },
      { keys: "Shift + Z", does: "Fit the whole video" },
      { keys: "?", does: "Show this list" },
    ],
  },
];

/** Every key the editor listens to. */
export const ShortcutsDialog: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => (
  <DialogRoot open={open} onOpenChange={(next) => !next && onClose()}>
    <DialogContent className="sm:max-w-3xl" aria-describedby={undefined}>
      <DialogTitle>Keyboard shortcuts</DialogTitle>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {GROUPS.map((group) => (
          <section key={group.title} className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-foreground/70">{group.title}</h3>
            <dl className="flex flex-col gap-1.5 text-sm">
              {group.shortcuts.map(({ keys, does }) => (
                <div key={keys} className="grid grid-cols-[2fr_3fr] gap-3">
                  <dt className="font-medium">{keys}</dt>
                  <dd className="text-muted-foreground">{does}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </DialogContent>
  </DialogRoot>
);
