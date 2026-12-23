import { cn } from "@anbase/ui";
import { MARK_DOT_RADIUS, MARK_TILE_RADIUS, MARK_VIEWBOX } from "./mark";

/** The product mark: an amber dot on an ink tile. */
export const LogoMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox={MARK_VIEWBOX} aria-hidden="true" className={cn("size-8 shrink-0", className)}>
    <rect width="100" height="100" rx={MARK_TILE_RADIUS} fill="var(--ink)" />
    <circle cx="50" cy="50" r={MARK_DOT_RADIUS} fill="var(--primary)" />
  </svg>
);

const Wordmark: React.FC = () => (
  <span className="font-wordmark text-[22px] leading-none font-bold tracking-[-0.03em]">
    clav
    <span className="relative inline-block">
      ı
      <span className="absolute left-1/2 top-0 size-[0.22em] -translate-x-1/2 rounded-full bg-primary" />
    </span>
    d
  </span>
);

export const Logo: React.FC<{ className?: string; markClassName?: string }> = ({
  className,
  markClassName,
}) => (
  <span className={cn("flex items-center gap-2.5", className)}>
    <LogoMark className={markClassName} />
    <Wordmark />
  </span>
);
