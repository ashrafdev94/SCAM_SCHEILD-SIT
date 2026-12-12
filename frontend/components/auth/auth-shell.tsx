import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-border bg-ink-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 hero-glow" aria-hidden />
        <div className="absolute inset-0 grid-bg" aria-hidden />
        <div className="relative">
          <Brand />
        </div>
        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-electric">ScamShield AI</p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.1] tracking-tight">
            Verify before you act.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            One workspace for suspicious messages, scam call transcripts and dangerous links.
            Explainable evidence, private processing, no paid LLM.
          </p>
          <div className="mt-8 space-y-3">
            {[
              "Calibrated ML plus 20 configurable threat rules",
              "Audio transcribed on the server and then deleted",
              "Reports you can export and delete at any time",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-[13px] text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-safe" />
                {item}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-[11px] text-muted-foreground">
          Risk assessments, not guarantees. Report fraud at cybercrime.gov.in · 1930.
        </p>
      </div>

      <div className="relative flex flex-col">
        <div className="flex items-center justify-between p-5 sm:p-7 lg:justify-end">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground lg:hidden">
            <ArrowLeft className="size-4" /> Home
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">
              Back to home
            </Link>
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-7">
              <div className="mb-6 lg:hidden">
                <Brand />
              </div>
              <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {children}
            {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
