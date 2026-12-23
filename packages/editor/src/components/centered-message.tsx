import { cn } from "@anbase/ui";
import type { LucideIcon } from "lucide-react";

export const MESSAGE_TONES = ["muted", "error"] as const;
export type MessageTone = (typeof MESSAGE_TONES)[number];

const TONE_CLASS: Record<MessageTone, string> = {
  muted: "text-muted-foreground",
  error: "text-destructive",
};
const ICON_CLASS: Record<MessageTone, string> = {
  muted: "bg-ink text-primary",
  error: "bg-destructive/10 text-destructive",
};

type Props = {
  children: React.ReactNode;
  tone?: MessageTone;
  icon?: LucideIcon;
  title?: string;
  action?: React.ReactNode;
  className?: string;
};

/** Fills its parent and centres a short message, with an optional icon, heading and call to action. */
export const CenteredMessage: React.FC<Props> = ({
  children,
  tone = "muted",
  icon: Icon,
  title,
  action,
  className,
}) => (
  <div
    className={cn(
      "flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-8 text-center",
      className,
    )}
  >
    {Icon && (
      <span className={cn("flex size-16 items-center justify-center rounded-xl", ICON_CLASS[tone])}>
        <Icon className="size-7" strokeWidth={1.75} />
      </span>
    )}
    {title && <h2 className="mt-1 text-xl font-semibold">{title}</h2>}
    <p className={cn("max-w-sm text-sm", TONE_CLASS[tone])}>{children}</p>
    {action}
  </div>
);
