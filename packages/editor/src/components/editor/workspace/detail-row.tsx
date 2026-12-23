import { cn } from "@anbase/ui";

const SECONDS_DECIMALS = 2;
export const SECONDS_STEP = 0.1;

export const seconds = (frames: number, fps: number) =>
  `${(frames / fps).toFixed(SECONDS_DECIMALS)}s`;

export const DetailRow: React.FC<{
  label: string;
  /** Puts the value under its label, for one that needs the whole width. */
  wide?: boolean;
  children: React.ReactNode;
}> = ({ label, wide, children }) => (
  <div className="contents">
    <dt className={cn("pt-0.5 text-muted-foreground", wide && "col-span-2")}>{label}</dt>
    <dd
      className={cn(
        "flex min-h-6 min-w-0 flex-col justify-center break-words",
        wide && "col-span-2",
      )}
    >
      {children}
    </dd>
  </div>
);

export const DETAIL_LIST_CLASS =
  "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-2 text-sm";
