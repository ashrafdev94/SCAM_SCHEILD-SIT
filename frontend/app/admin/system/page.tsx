"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, AudioLines, Cpu, Database, ExternalLink, Loader2, RefreshCw, Server, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";
import type { SystemHealth } from "@/types";

function StatusCard({
  title,
  icon: Icon,
  status,
  tone,
  rows,
  note,
}: {
  title: string;
  icon: typeof Database;
  status: string;
  tone: "safe" | "warn" | "danger";
  rows: { label: string; value: React.ReactNode }[];
  note?: string;
}) {
  const tones = {
    safe: "border-emerald-500/30 bg-emerald-500/5 text-emerald-400",
    warn: "border-amber-500/30 bg-amber-500/5 text-amber-400",
    danger: "border-red-500/30 bg-red-500/5 text-red-400",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-electric" /> {title}
        </div>
        <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider", tones[tone])}>{status}</span>
      </div>
      <dl className="mt-4 space-y-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border/60 pb-2 text-[12px] last:border-0">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="text-right font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{note}</p>}
    </div>
  );
}

export default function AdminSystemPage() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setHealth(await api.admin.systemHealth());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load system health.");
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
        eyebrow="System health"
        title="Service status"
        description="Live checks of the database, ML artifact, transcription engine and API configuration."
        actions={<Button variant="outline" size="sm" onClick={() => void load()}>{loading ? <Loader2 className="animate-spin" /> : <RefreshCw />} Refresh</Button>}
      />

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-400">{error}</div>
      ) : loading || !health ? (
        <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-56" />)}</div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatusCard
              title="Database"
              icon={Database}
              status={health.database.status === "ok" ? "Operational" : "Issue"}
              tone={health.database.status === "ok" ? "safe" : "danger"}
              rows={[
                { label: "Engine", value: health.database.engine },
                { label: "Query latency", value: `${health.database.latency_ms} ms` },
                { label: "Connection", value: health.database.status },
              ]}
              note="SQLite is used locally. Use PostgreSQL with Alembic migrations in production."
            />
            <StatusCard
              title="ML classifier"
              icon={Cpu}
              status={health.model.available ? "Loaded" : "Unavailable"}
              tone={health.model.available ? "safe" : "danger"}
              rows={[
                { label: "Version", value: health.model.version || "No artifact" },
                { label: "Algorithm", value: health.model.algorithm || "—" },
                { label: "Trained", value: health.model.trained_at ? formatDate(health.model.trained_at) : "—" },
                { label: "Test F1 (spam)", value: health.model.test_f1 != null ? health.model.test_f1.toFixed(4) : "—" },
              ]}
              note="If the artifact is missing, analysis continues with rules only and reports that limitation."
            />
            <StatusCard
              title="Transcription"
              icon={AudioLines}
              status={health.whisper.available ? "Ready" : "Unavailable"}
              tone={health.whisper.available ? "safe" : "warn"}
              rows={[
                { label: "Engine", value: "Faster-Whisper" },
                { label: "Model", value: health.whisper.model_size },
                { label: "Device", value: health.whisper.device },
                { label: "Enabled", value: health.whisper.enabled ? "Yes" : "No" },
              ]}
              note={health.whisper.error || "The first transcription downloads the model, so it needs network access and may be slow."}
            />
            <StatusCard
              title="API"
              icon={Server}
              status="Operational"
              tone="safe"
              rows={[
                { label: "Status", value: health.api.status },
                { label: "Debug mode", value: health.api.debug ? "On" : "Off" },
                { label: "Docs", value: <Link href="/docs" className="inline-flex items-center gap-1 text-electric hover:underline">OpenAPI <ExternalLink className="size-3" /></Link> },
              ]}
              note="Disable debug mode and set COOKIE_SECURE=true behind HTTPS in production."
            />
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><Activity className="size-4 text-electric" /> Model limitations</div>
            <ul className="mt-3 grid gap-2 text-[12px] leading-relaxed text-muted-foreground sm:grid-cols-2">
              <li>• The model is trained on public English SMS spam plus a small curated Indian set.</li>
              <li>• The benchmark does not represent every Indian financial scam.</li>
              <li>• Calibrated confidence is not a probability of financial loss.</li>
              <li>• Re-train and re-evaluate on reviewed, current data before production use.</li>
              <li>• Audio transcription errors can reduce detection quality.</li>
              <li>• URL analysis checks structure only; it does not open links.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-[12px] leading-relaxed text-muted-foreground">
            <div className="flex items-center gap-2 font-medium text-amber-400"><AlertTriangle className="size-4" /> Production checks</div>
            <p className="mt-2">
              Rotate <code className="rounded bg-muted px-1">SECRET_KEY</code>, use PostgreSQL, enable
              HTTPS cookies, restrict CORS origins, configure backups and a real mail provider for
              password resets. The in-process rate limiter should be replaced by a shared store.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-[12px] text-muted-foreground">
            <ShieldCheck className="size-4 text-safe" /> All admin endpoints require a server-side role check and a valid CSRF token.
          </div>
        </div>
      )}
    </div>
  );
}
