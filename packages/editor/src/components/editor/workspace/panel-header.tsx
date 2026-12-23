import type { LucideIcon } from "lucide-react";

/** The tinted band every editor card starts with: its icon and name, then the card's own controls. */
export const PanelHeader: React.FC<{
  title: string;
  icon?: LucideIcon;
  children?: React.ReactNode;
}> = ({ title, icon: Icon, children }) => (
  <div className="flex h-10 shrink-0 items-center justify-between gap-2 bg-(--panel-head) px-3">
    <h2 className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
      {Icon && <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
      <span className="truncate">{title}</span>
    </h2>
    {children}
  </div>
);
