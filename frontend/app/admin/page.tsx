"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowUpRight, RefreshCw, ShieldAlert, UserCheck, Users } from "lucide-react";

import { CategoryBars, RiskDonut } from "@/components/dashboard/charts";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { AdminStats, AuditLog, Paginated } from "@/types";

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [logs, setLogs] = useState<Paginated<AuditLog> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, logsData] = await Promise.all([api.admin.stats(), api.admin.auditLogs(1)]);
      setStats(statsData);
      setLogs(logsData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load admin statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="System overview"
        description="Real database counts from the whole platform. Message contents are not shown here."
        actions={
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw /> Refresh
          </Button>
        }
      />

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-400">{error}</div>
      ) : loading || !stats ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-32" />)}
          </div>
          <Skeleton className="h-80" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Registered users" value={stats.users.total} icon={Users} tone="electric" hint={`${stats.users.new_last_7_days} new in 7 days`} />
            <StatCard label="Active accounts" value={stats.users.active} icon={UserCheck} tone="safe" hint={`${stats.users.disabled} disabled`} />
            <StatCard label="Total analyses" value={stats.analyses.total} icon={Activity} tone="violet" hint={`${stats.analyses.last_7_days} in 7 days`} />
            <StatCard label="Threats identified" value={stats.analyses.threats} icon={ShieldAlert} tone="danger" hint="Across all users" />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-sm font-semibold">Threat categories</h2>
                  <p className="text-[11px] text-muted-foreground">Counts only, no message contents</p>
                </div>
                <Link href="/admin/rules" className="text-[11px] text-electric hover:underline">Manage rules</Link>
              </div>
              <CategoryBars data={stats.category_distribution.slice(0, 8)} />
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-display text-sm font-semibold">Risk distribution</h2>
              <p className="text-[11px] text-muted-foreground">All analyses</p>
              <RiskDonut data={stats.risk_distribution} />
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                {Object.entries(stats.analyses.by_type).map(([type, count]) => (
                  <div key={type}>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{type}</p>
                    <p className="text-sm font-semibold tabular-nums">{count}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[0.7fr_1.3fr]">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-display text-sm font-semibold">Users</h2>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="tabular-nums">{stats.users.total}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Admins</span><span className="tabular-nums">{stats.users.admins}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Disabled</span><span className="tabular-nums">{stats.users.disabled}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">New (7 days)</span><span className="tabular-nums">{stats.users.new_last_7_days}</span></div>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                <Link href="/admin/users">Manage users <ArrowUpRight /></Link>
              </Button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">Recent system activity</h2>
                <Link href="/admin/audit" className="text-[11px] text-electric hover:underline">Audit logs</Link>
              </div>
              <div className="mt-3 divide-y divide-border/60">
                {(logs?.items || []).slice(0, 7).map((log) => (
                  <div key={log.id} className="flex items-center gap-3 py-2.5">
                    <span className="size-1.5 shrink-0 rounded-full bg-electric" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium">{log.action}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{log.actor_email || "anonymous"} · {log.ip_address || "unknown IP"}</p>
                    </div>
                    <span className="shrink-0 text-[10.5px] text-muted-foreground">{formatDate(log.created_at)}</span>
                  </div>
                ))}
                {!logs?.items.length && <p className="py-4 text-center text-xs text-muted-foreground">No audit events yet.</p>}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-[12px] leading-relaxed text-muted-foreground">
            <span className="font-medium text-amber-400">Privacy: </span>
            Admin analytics deliberately exclude message text, transcripts and audio. Use the audit
            logs for security review. Access to individual analyses is limited to the owner and
            protected server-side.
          </div>
        </div>
      )}
    </div>
  );
}
