import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
  {
    variants: {
      variant: {
        default: "border-border bg-muted/70 text-foreground",
        low: "border-emerald-500/35 bg-emerald-500/10 text-emerald-400",
        medium: "border-amber-500/35 bg-amber-500/10 text-amber-400",
        high: "border-orange-500/35 bg-orange-500/10 text-orange-400",
        critical: "border-red-500/40 bg-red-500/10 text-red-400",
        info: "border-blue-500/35 bg-blue-500/10 text-blue-400",
        violet: "border-violet-500/35 bg-violet-500/10 text-violet-400",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
