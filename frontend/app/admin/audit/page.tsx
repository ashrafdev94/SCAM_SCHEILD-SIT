"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { AuditLog, Paginated } from "@/types";

export default function AdminAuditPage() {
  const [data, setData] = useState<Paginated<AuditLog> | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.admin.auditLogs(page));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        eyebrow="Audit logs"
        title="Security event trail"
        description="Logins, admin changes and account events. Audit records never include passwords, OTPs or message contents."
        actions={<Button variant="outline" size="sm" onClick={() => void load()}>{loading ? <Loader2 className="animate-spin" /> : null} Refresh</Button>}
      />

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-400">{error}</div>
      ) : loading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-14" />)}</div>
      ) : !data?.items.length ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No audit events yet.</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="hidden border-b border-border bg-muted/30 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid sm:grid-cols-[0.9fr_1fr_1.4fr_0.7fr]">
            <span>Event</span><span>Actor</span><span>Detail</span><span className="text-right">Time</span>
          </div>
          <div className="divide-y divide-border/60">
            {data.items.map((log) => (
              <div key={log.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[0.9fr_1fr_1.4fr_0.7fr] sm:items-center">
                <span className="font-mono text-[11px] font-medium">{log.action}</span>
                <span className="truncate text-[11.5px] text-muted-foreground">{log.actor_email || "anonymous"}</span>
                <span className="truncate text-[11px] text-muted-foreground">
                  {Object.keys(log.detail || {}).length ? JSON.stringify(log.detail) : "—"}
                </span>
                <span className="text-[10.5px] text-muted-foreground sm:text-right">
                  {formatDate(log.created_at)}
                  <span className="block text-[10px] opacity-70">{log.ip_address || "unknown IP"}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>{data.total} events</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={data.page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                <ChevronLeft /> Previous
              </Button>
              <span className="tabular-nums">{data.page} / {data.pages}</span>
              <Button variant="outline" size="sm" disabled={data.page >= data.pages} onClick={() => setPage((value) => value + 1)}>
                Next <ChevronRight />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
