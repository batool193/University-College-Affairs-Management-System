import { getRoleConfig } from "@/lib/roles";
import { cn } from "@/lib/utils";

interface RoleBadgeProps {
  role: string;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const config = getRoleConfig(role);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        config.badgeClass,
        className
      )}
    >
      {config.label}
    </span>
  );
}
