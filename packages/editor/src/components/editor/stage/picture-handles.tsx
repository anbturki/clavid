import { cn } from "@anbase/ui";
import { useEffect, useRef } from "react";
import type { TimelineSelection } from "@/lib/element-rows";
import { cornersOf, onPicture, type Point } from "@/lib/picture-box";
import { type Handle, pictureThing } from "@/lib/picture-moves";
import { drawnNode, fillsPicture, pickAt } from "./pick";
import { thingName } from "./thing-name";
import { useMeasured } from "./use-measured";
import type { usePan } from "./use-pan";
import { type PictureEditing, usePictureDrag } from "./use-picture-drag";

const HANDLES: readonly Handle[] = [
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
];
const ROOM_FOR_SIDES_PX = 36;
const STEP = 1;
const BIG_STEP = 10;
const ARROWS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
const CURSORS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"] as const;

/** The resize arrow that points the way this handle pulls, also when the thing is turned. */
const cursorFor = (away: Point) => {
  const angle = (Math.atan2(away.y, away.x) * 180) / Math.PI;
  return CURSORS[Math.round((angle + 360) / 45) % CURSORS.length];
};

const isCorner = ({ x, y }: Handle) => x !== 0 && y !== 0;
const same = (a: TimelineSelection | undefined, b: TimelineSelection) =>
  a?.clip === b.clip && a.element === b.element;

type PictureHandlesProps = PictureEditing & {
  selected: TimelineSelection | undefined;
  onSelect: (selection: TimelineSelection | undefined) => void;
  playing: boolean;
  onPause: () => void;
  /** Drags the view when the preview is zoomed in; left out when all of it shows. */
  pan: ReturnType<typeof usePan> | undefined;
};

/** Lies over the preview: a press picks what is drawn there, a drag moves it, and the handles change its size. */
export const PictureHandles: React.FC<PictureHandlesProps> = (props) => {
  const { timeline, page, selected, onSelect, playing, onPause, pan } = props;
  const measured = useMeasured(page, selected, timeline);
  const drag = usePictureDrag(props);
  const box = playing ? undefined : measured;
  const thing = selected && box && pictureThing(timeline, selected, box);

  const frame = useRef<HTMLDivElement>(null);
  const wantsKeys = useRef(false);
  // The frame appears a moment after the press that picked it, once the preview has been measured.
  useEffect(() => {
    if (!wantsKeys.current || !frame.current) return;
    wantsKeys.current = false;
    frame.current.focus({ preventScroll: true });
  });

  const press = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !page) return;
    onPause();
    const area = e.currentTarget.getBoundingClientRect();
    const at = { x: e.clientX - area.left, y: e.clientY - area.top };
    const picked = pickAt(page, timeline, at);
    if (!picked) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      onSelect(undefined);
      pan?.onPointerDown(e);
      return;
    }
    wantsKeys.current = true;
    if (!same(selected, picked)) onSelect(picked);
    const node = drawnNode(page, picked);
    // A background moves only once it is picked, so missing something small never drags it away.
    if (pan) pan.onPointerDown(e);
    else if (node && !fillsPicture(node)) drag.startMove(e, picked);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const way = ARROWS[e.key];
    if (!way || !selected || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    const step = e.shiftKey ? BIG_STEP : STEP;
    drag.nudge(selected, { x: way.x * step, y: way.y * step });
  };

  const corners = box && cornersOf(box);
  const centre = box && onPicture(box.own, { x: box.size.width / 2, y: box.size.height / 2 });
  const wide =
    corners?.[0] && corners[1]
      ? Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y)
      : 0;
  const high =
    corners?.[0] && corners[3]
      ? Math.hypot(corners[3].x - corners[0].x, corners[3].y - corners[0].y)
      : 0;
  const shows = (handle: Handle) => {
    if (!thing) return false;
    if (isCorner(handle)) return thing.corners;
    return thing.sides && (handle.x === 0 ? wide : high) >= ROOM_FOR_SIDES_PX;
  };

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the layer list picks the same things with the keyboard */}
      <div
        aria-hidden
        {...pan}
        className={cn("absolute inset-0 touch-none", pan && "cursor-grab active:cursor-grabbing")}
        onPointerDown={press}
        // The browser would move the focus to the page after the press, and the arrow keys with it.
        onMouseDown={(e) => e.preventDefault()}
      />
      {selected && box && corners && centre && thing && (
        <>
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            <title>Selected</title>
            <polygon
              points={corners.map(({ x, y }) => `${x},${y}`).join(" ")}
              className="fill-none stroke-primary"
              strokeWidth={1.5}
              strokeDasharray={thing.movable ? undefined : "4 3"}
            />
          </svg>
          {/* biome-ignore lint/a11y/useSemanticElements: a group of handles is not a fieldset */}
          <div
            ref={frame}
            role="group"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the selected thing from here
            tabIndex={0}
            aria-label={`${thingName(timeline, selected)} on the picture: drag or use the arrow keys to move it`}
            title={thing.note}
            className={cn(
              "absolute touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring",
              thing.movable && "cursor-move",
            )}
            style={{
              left: centre.x - wide / 2,
              top: centre.y - high / 2,
              width: wide,
              height: high,
              rotate: `${Math.atan2(box.own.right.y, box.own.right.x)}rad`,
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.focus({ preventScroll: true });
              drag.startMove(e, selected);
            }}
            onKeyDown={onKeyDown}
            onKeyUp={(e) => e.key in ARROWS && drag.endNudge(selected)}
            onBlur={() => drag.endNudge(selected)}
          />
          {HANDLES.filter(shows).map((handle) => {
            const at = onPicture(box.own, {
              x: ((handle.x + 1) / 2) * box.size.width,
              y: ((handle.y + 1) / 2) * box.size.height,
            });
            const away = { x: at.x - centre.x, y: at.y - centre.y };
            return (
              <div
                key={`${handle.x},${handle.y}`}
                aria-hidden
                data-handle={`${handle.x},${handle.y}`}
                className="absolute flex size-4 -translate-1/2 touch-none items-center justify-center"
                style={{ left: at.x, top: at.y, cursor: cursorFor(away) }}
                onPointerDown={(e) => {
                  if (e.button === 0) drag.startResize(e, selected, handle);
                }}
              >
                <span className="size-2.5 rounded-full bg-white shadow-[0_0_0_1.5px_var(--primary)]" />
              </div>
            );
          })}
        </>
      )}
      {drag.lines.x.map((x) => (
        <div
          key={x}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-px bg-playhead"
          style={{ left: Math.round(x) }}
        />
      ))}
      {drag.lines.y.map((y) => (
        <div
          key={y}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 h-px bg-playhead"
          style={{ top: Math.round(y) }}
        />
      ))}
    </>
  );
};
