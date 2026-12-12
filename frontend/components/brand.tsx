import Link from "next/link";

import { cn } from "@/lib/utils";

export function Brand({ href = "/", compact = false, className }: { href?: string; compact?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-electric to-violet shadow-glow">
        <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" aria-hidden>
          <path
            d="M12 2.6 4.8 5.4v5.5c0 4.6 3 8.9 7.2 10.5 4.2-1.6 7.2-5.9 7.2-10.5V5.4L12 2.6Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="m8.7 11.8 2.2 2.2 4.4-4.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="absolute inset-0 rounded-xl ring-1 ring-white/20" />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-semibold tracking-tight text-foreground">
          ScamShield <span className="text-electric">AI</span>
        </span>
      )}
    </Link>
  );
}
