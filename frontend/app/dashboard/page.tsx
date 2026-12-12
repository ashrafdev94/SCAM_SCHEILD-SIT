"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  FileAudio,
  FileSearch,
  Link2,
  MailWarning,
  MessageSquareWarning,
  Mic,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { CategoryBars, RiskDonut, TrendChart } from "@/components/dashboard/charts";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { securityTips } from "@/lib/demo";
import { cn, timeAgo, typeLabel } from "@/lib/utils";
import type { DashboardStats } from "@/types";

const CyberCommand3D = dynamic(
  () => import("@/components/dashboard/cyber-command-3d").then((m) => m.CyberCommand3D),
  { ssr: false },
);

const ranges = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];

const quickScanners = [
  {
    href: "/dashboard/text-scanner",
    icon: MessageSquareWarning,
    title: "Check a message",
    text: "OTP requests, fake alerts, KYC pressure",
    tone: "bg-electric/10 text-electric",
  },
  {
    href: "/dashboard/voice-scanner",
    icon: Mic,
    title: "Analyse a call",
    text: "Transcribe and scan a recording",
    tone: "bg-violet/10 text-violet",
  },
  {
    href: "/dashboard/url-scanner",
    icon: Link2,
    title: "Inspect a link",
    text: "Structure, lookalikes, risky paths",
    tone: "bg-safe/10 text-safe",
  },
];

const typeIcon: Record<string, typeof MessageSquareWarning> = {
  text: MessageSquareWarning,
  audio: FileAudio,
  url: Link2,
  email: MailWarning,
  document: FileSearch,
  qr: QrCode,
};

export default function DashboardPage() {
  const [range, setRange] = useState("30d");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (selected: string) => {
    setLoading(true);
    setError(null);
    try {
      setStats(await api.dashboard.stats(selected));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(range);
  }, [range, load]);

  const firstName = stats?.user.full_name.split(" ")[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title={loading && !stats ? "Your security overview" : `${greeting}, ${firstName || "there"}`}
        description="Every number below comes from analyses saved in your account. Nothing is simulated."
        actions={
          <div className="flex rounded-xl border border-border bg-card p-1">
            {ranges.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setRange(item.value)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium transition-colors",
                  range === item.value ? "bg-electric/15 text-electric" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
      />

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center">
          <p className="text-sm text-red-400">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load(range)}>
            <RefreshCw /> Try again
          </Button>
        </div>
      ) : loading && !stats ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-32" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : stats ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total analyses" value={stats.totals.analyses} icon={ScanLine} tone="electric" hint="In the selected period" />
            <StatCard label="Threats identified" value={stats.totals.threats} icon={ShieldAlert} tone="danger" hint={`${stats.totals.suspicious} suspicious`} />
            <StatCard label="Voice analyses" value={stats.totals.voice} icon={Mic} tone="violet" hint="Transcripts only, audio deleted" />
            <StatCard label="URLs checked" value={stats.totals.urls} icon={Link2} tone="safe" hint="Links are never opened" />
          </div>

          {!stats.has_data ? (
            <EmptyState
              icon={ShieldCheck}
              title="Your dashboard is ready for the first check"
              description="Nothing is pre-filled here. Run a message, voice or URL scan and your real analytics will appear."
              action={
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button asChild size="sm"><Link href="/dashboard/text-scanner">Check a message <ArrowRight /></Link></Button>
                  <Button asChild size="sm" variant="outline"><Link href="/dashboard/url-scanner">Inspect a URL</Link></Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-sm font-semibold">Analysis activity</h2>
                    <p className="text-[11px] text-muted-foreground">Analyses and threats by day</p>
                  </div>
                  <div className="flex gap-3 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-electric" />Analyses</span>
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-red-500" />Threats</span>
                  </div>
                </div>
                <TrendChart data={stats.trend} />
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="font-display text-sm font-semibold">Risk distribution</h2>
                <p className="text-[11px] text-muted-foreground">All analyses in this period</p>
                <RiskDonut data={stats.risk_distribution} />
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-semibold">3D Cyber Command Center</h2>
                <p className="text-[11px] text-muted-foreground">
                  Live architecture topology reflecting real platform module states
                </p>
              </div>
              <Link href="/dashboard/universal-scanner" className="text-[11px] text-electric hover:underline">
                Open Universal Scanner →
              </Link>
            </div>
            <CyberCommand3D
              threatsCount={stats.totals.threats}
              suspiciousCount={stats.totals.suspicious}
              totalScans={stats.totals.analyses}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">Recent activity</h2>
                <Link href="/dashboard/history" className="text-[11px] text-electric hover:underline">
                  View all
                </Link>
              </div>
              {stats.recent.length ? (
                <div className="divide-y divide-border/60">
                  {stats.recent.map((item) => {
                    const Icon = typeIcon[item.analysis_type] || ScanLine;
                    return (
                      <Link
                        key={item.public_id}
                        href={`/dashboard/history/${item.public_id}`}
                        className="flex items-center gap-3 py-3 transition-colors hover:bg-accent/30"
                      >
                        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                          <Icon className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px]">{item.preview || "Saved analysis"}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {typeLabel(item.analysis_type)} · {timeAgo(item.created_at)}
                          </p>
                        </div>
                        <RiskBadge level={item.risk_level} />
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No activity in this period.</p>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-3 font-display text-sm font-semibold">Quick scanners</h2>
              <div className="space-y-2">
                {quickScanners.map((scanner) => (
                  <Link
                    key={scanner.href}
                    href={scanner.href}
                    className="group flex items-center gap-3 rounded-xl border border-border/70 p-3 transition-colors hover:border-electric/40"
                  >
                    <div className={cn("grid size-9 shrink-0 place-items-center rounded-lg", scanner.tone)}>
                      <scanner.icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium">{scanner.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{scanner.text}</p>
                    </div>
                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {stats.has_data && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="font-display text-sm font-semibold">Scam categories you checked</h2>
                <p className="text-[11px] text-muted-foreground">Top categories in this period</p>
                <CategoryBars data={stats.category_distribution} />
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="size-4 text-violet" /> Security tips
                </div>
                <ul className="space-y-3">
                  {securityTips.slice(0, 4).map((tip) => (
                    <li key={tip.title} className="rounded-xl border border-border/60 p-3">
                      <p className="text-[13px] font-medium">{tip.title}</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{tip.text}</p>
                    </li>
                  ))}
                </ul>
                <Link href="/dashboard/education" className="mt-3 inline-block text-[11px] text-electric hover:underline">
                  Learn more security basics
                </Link>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <ClipboardList className="size-4 text-electric" />
              Need the full picture? Filter, search and export every saved analysis.
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/history">Open history</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
