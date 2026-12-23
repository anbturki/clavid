import { cn } from "@anbase/ui";
import { KEY_SEGMENT, type KeySegment } from "@/lib/keyframes";

/** As in After Effects: a diamond moves in a straight line, a rounded one eases, a square holds then jumps. */
const SHAPES = {
  linear: "rotate-45 rounded-[1px]",
  eased: "rotate-45 rounded-[40%]",
  hold: "rounded-[1px]",
} as const satisfies Record<KeySegment, string>;

export const KeyMark: React.FC<{
  segment: KeySegment | undefined;
  /** On the playhead: drawn solid. */
  filled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}> = ({ segment, filled, className, style }) => (
  <span
    aria-hidden
    style={style}
    className={cn(
      "inline-block size-2 shrink-0 border border-current",
      SHAPES[segment ?? KEY_SEGMENT.linear],
      filled ? "bg-current" : "bg-transparent",
      className,
    )}
  />
);
