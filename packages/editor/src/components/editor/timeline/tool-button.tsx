import { Button, Tooltip } from "@anbase/components";
import type { LucideIcon } from "lucide-react";

export const ToolButton: React.FC<{
  icon: LucideIcon;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}> = ({ icon: Icon, label, disabled, onClick }) => (
  <Tooltip content={label}>
    <Button size="icon-xs" variant="ghost" onClick={onClick} disabled={disabled} aria-label={label}>
      <Icon />
    </Button>
  </Tooltip>
);
