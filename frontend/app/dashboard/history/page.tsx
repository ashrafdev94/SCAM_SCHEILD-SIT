"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileAudio,
  FileSearch,
  Link2,
  Loader2,
  MailWarning,
  MessageSquareWarning,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError, downloadReport } from "@/lib/api";
import { cn, formatDate, timeAgo, typeLabel } from "@/lib/utils";
import type { AnalysisSummary, Paginated } from "@/types";

const typeIcon: Record<string, typeof MessageSquareWarning> = {
  text: MessageSquareWarning,
  audio: FileAudio,
  url: Link2,
  email: MailWarning,
  document: FileSearch,
  qr: QrCode,
};

function HistoryContent() {
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [type, setType] = useState("all");
  const [risk, setRisk] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AnalysisSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.history.list({
        q: query.trim() || undefined,
        type: type === "all" ? undefined : type,
        risk: risk === "all" ? undefined : risk,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        sort,
        page,
        page_size: 10,
      });
      setData(result);
      setSelected([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your history.");
    } finally {
      setLoading(false);
    }
  }, [query, type, risk, fromDate, toDate, sort, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const removeOne = async (id: string) => {
    if (!window.confirm("Delete this analysis and its report? This cannot be undone.")) return;
    try {
      await api.history.remove(id);
      toast.success("Analysis deleted");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Delete failed.");
    }
  };

  const removeSelected = async () => {
    if (!selected.length) return;
    if (!window.confirm(`Delete ${selected.length} selected analyses? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await api.history.bulkRemove(selected);
      toast.success("Selected analyses deleted");
      void load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Bulk delete failed.");
    } finally {
      setBusy(false);
    }
  };

  const download = async (id: string) => {
    try {
      await downloadReport(id);
      toast.success("Report downloaded");
    } catch {
      toast.error("Report download failed.");
    }
  };

  const resetFilters = () => {
    setQuery("");
    setType("all");
    setRisk("all");
    setFromDate("");
    setToDate("");
    setSort("newest");
    setPage(1);
  };

  const activeFilters = query || type !== "all" || risk !== "all" || fromDate || toDate;

  return (
    <div>
      <PageHeader
        eyebrow="Analysis history"
        title="Every check you have saved"
        description="Search, filter and delete your analyses. Each record is visible only to your account."
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={api.history.exportCsvUrl({ type, risk })} download="scamshield-history.csv">
                <Download /> Export CSV
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw /> Refresh
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.7fr_0.7fr_0.9fr_0.9fr_0.8fr]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            placeholder="Search content…"
            className="h-10 pl-9"
          />
        </div>
        <Select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }} aria-label="Filter by type">
          <option value="all">All types</option>
          <option value="text">Message</option>
          <option value="audio">Voice</option>
          <option value="url">URL</option>
          <option value="email">Email</option>
          <option value="document">Document</option>
          <option value="qr">QR Code</option>
        </Select>
        <Select value={risk} onChange={(event) => { setRisk(event.target.value); setPage(1); }} aria-label="Filter by risk">
          <option value="all">All risk levels</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </Select>
        <Input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} aria-label="From date" className="h-10" />
        <Input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} aria-label="To date" className="h-10" />
        <Select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="risk_desc">Highest risk</option>
          <option value="risk_asc">Lowest risk</option>
        </Select>
      </div>

      {activeFilters && (
        <div className="mb-3 flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <X /> Clear filters
          </Button>
          {selected.length > 0 && (
            <Button variant="danger" size="sm" onClick={removeSelected} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
              Delete selected ({selected.length})
            </Button>
          )}
        </div>
      )}

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center">
          <p className="text-sm text-red-400">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>Try again</Button>
        </div>
      ) : loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-16" />)}
        </div>
      ) : !data || data.total === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={activeFilters ? "No analyses match these filters" : "No analyses yet"}
          description={
            activeFilters
              ? "Try a different search term, type or date range."
              : "Run a message, voice or URL scan. Your saved results will appear here."
          }
          action={
            activeFilters ? (
              <Button size="sm" variant="outline" onClick={resetFilters}>Clear filters</Button>
            ) : (
              <Button asChild size="sm"><Link href="/dashboard/text-scanner">Run your first scan</Link></Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="hidden items-center gap-3 border-b border-border bg-muted/30 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid sm:grid-cols-[28px_1.6fr_0.55fr_0.55fr_0.55fr_1fr]">
            <span />
            <span>Content</span>
            <span>Type</span>
            <span>Risk</span>
            <span>Score</span>
            <span className="text-right">Date / actions</span>
          </div>
          <div className="divide-y divide-border/60">
            {data.items.map((item) => {
              const Icon = typeIcon[item.analysis_type] || ClipboardList;
              const checked = selected.includes(item.public_id);
              return (
                <div key={item.public_id} className="group grid gap-2 px-4 py-3 transition-colors hover:bg-accent/20 sm:grid-cols-[28px_1.6fr_0.55fr_0.55fr_0.55fr_1fr] sm:items-center sm:gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    aria-label={`Select ${item.preview}`}
                    onChange={() =>
                      setSelected((current) =>
                        checked ? current.filter((id) => id !== item.public_id) : [...current, item.public_id],
                      )
                    }
                    className="size-4 rounded border-input accent-blue-600"
                  />
                  <Link href={`/dashboard/history/${item.public_id}`} className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px]">{item.preview || "Saved analysis"}</span>
                      <span className="block text-[10.5px] text-muted-foreground">{item.public_id.slice(0, 8)} · {timeAgo(item.created_at)}</span>
                    </span>
                  </Link>
                  <span className="text-[11px] text-muted-foreground sm:text-xs">{typeLabel(item.analysis_type)}</span>
                  <span><RiskBadge level={item.risk_level} /></span>
                  <span className="text-xs tabular-nums text-muted-foreground">{Math.round(item.risk_score)}</span>
                  <div className="flex items-center justify-between gap-1 sm:justify-end">
                    <span className="hidden text-[11px] text-muted-foreground lg:block">{formatDate(item.created_at, false)}</span>
                    <button
                      type="button"
                      onClick={() => void download(item.public_id)}
                      aria-label="Download PDF report"
                      className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Download className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeOne(item.public_id)}
                      aria-label="Delete analysis"
                      className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing {(data.page - 1) * data.page_size + 1}–{Math.min(data.page * data.page_size, data.total)} of {data.total}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={data.page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                <ChevronLeft /> Previous
              </Button>
              <span className="px-1 tabular-nums">{data.page} / {data.pages}</span>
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

export default function HistoryPage() {
  return (
    <Suspense fallback={<div className={cn("space-y-2")}>{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-16" />)}</div>}>
      <HistoryContent />
    </Suspense>
  );
}
