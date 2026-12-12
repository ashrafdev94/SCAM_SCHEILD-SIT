"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError, downloadReport } from "@/lib/api";
import { categoryLabel, cn, formatDate, typeLabel } from "@/lib/utils";
import type { AnalysisSummary } from "@/types";

export default function ReportsPage() {
  const [items, setItems] = useState<AnalysisSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "high">("high");
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.history.list({ page_size: 50, sort: "newest" });
      setTotal(result.total);
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = filter === "high" ? items.filter((item) => item.risk_level === "HIGH" || item.risk_level === "CRITICAL") : items;

  const download = async (id: string) => {
    setDownloading(id);
    try {
      await downloadReport(id);
      toast.success("Report downloaded");
    } catch {
      toast.error("Report download failed.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Security reports"
        title="Reports ready to share or archive"
        description="Every saved analysis has a PDF report with the score, evidence, recommendations, model information and limitations."
        actions={
          <div className="flex rounded-xl border border-border bg-card p-1">
            {[
              { value: "high", label: "High & critical" },
              { value: "all", label: "All reports" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value as "all" | "high")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                  filter === option.value ? "bg-electric/15 text-electric" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Saved analyses</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{total}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">High & critical</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-orange-400">
            {items.filter((item) => item.risk_level === "HIGH" || item.risk_level === "CRITICAL").length}
          </p>
          <p className="text-[10px] text-muted-foreground">In the latest 50 records</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">PDF format</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-medium"><FileText className="size-4 text-electric" /> Generated on demand</p>
          <p className="mt-1 text-[10px] text-muted-foreground">Owner or administrator only</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-400">{error}</div>
      ) : loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-16" />)}</div>
      ) : !visible.length ? (
        <EmptyState
          icon={ShieldAlert}
          title={filter === "high" ? "No high-risk reports yet" : "No reports yet"}
          description={
            filter === "high"
              ? "Reports appear when an analysis is rated HIGH or CRITICAL. You can still download every saved analysis from history."
              : "Run a scan, then return here to download a PDF report."
          }
          action={<Button asChild size="sm"><Link href="/dashboard/history">Open analysis history</Link></Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="hidden border-b border-border bg-muted/30 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid sm:grid-cols-[1.8fr_0.6fr_0.6fr_1fr_auto]">
            <span>Analysis</span><span>Type</span><span>Risk</span><span>Category / date</span><span>Report</span>
          </div>
          <div className="divide-y divide-border/60">
            {visible.map((item) => (
              <div key={item.public_id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1.8fr_0.6fr_0.6fr_1fr_auto] sm:items-center">
                <Link href={`/dashboard/history/${item.public_id}`} className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{item.preview || "Saved analysis"}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{item.public_id.slice(0, 8)}</p>
                </Link>
                <span className="text-[11px] text-muted-foreground">{typeLabel(item.analysis_type)}</span>
                <span><RiskBadge level={item.risk_level} /></span>
                <div className="text-[11px] text-muted-foreground">
                  <p>{categoryLabel(item.category)}</p>
                  <p className="text-[10px]">{formatDate(item.created_at, false)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => void download(item.public_id)} disabled={downloading === item.public_id}>
                  {downloading === item.public_id ? <Loader2 className="animate-spin" /> : <Download />}
                  PDF
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
