import { Badge } from "@/components/ui/badge";
import { cn, riskTheme } from "@/lib/utils";

export function RiskBadge({ level, className }: { level: string; className?: string }) {
  const theme = riskTheme(level);
  const variant = level.toLowerCase() as "low" | "medium" | "high" | "critical";
  return (
    <Badge variant={variant} className={className}>
      <span className={cn("size-1.5 rounded-full", theme.dot)} />
      {theme.label}
    </Badge>
  );
}
