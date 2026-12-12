import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = "default",
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  hint?: string;
  tone?: "default" | "electric" | "violet" | "safe" | "danger";
}) {
  const tones = {
    default: "bg-muted text-muted-foreground",
    electric: "bg-electric/10 text-electric",
    violet: "bg-violet/10 text-violet",
    safe: "bg-safe/10 text-safe",
    danger: "bg-red-500/10 text-red-400",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
          {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
        </div>
        <div className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tones[tone])}>
          <Icon className="size-[18px]" />
        </div>
      </div>
    </div>
  );
}
