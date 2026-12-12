"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Info,
  Link2,
  Loader2,
  Mic,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { EvidenceText } from "@/components/dashboard/evidence-text";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Button } from "@/components/ui/button";
import { api, downloadReport } from "@/lib/api";
import {
  categoryLabel,
  classificationLabel,
  cn,
  formatDate,
  riskTheme,
  typeLabel,
} from "@/lib/utils";
import { toast } from "sonner";
import type { Analysis } from "@/types";

function ScoreRing({ score, level }: { score: number; level: string }) {
  const theme = riskTheme(level);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;
  const color =
    level === "CRITICAL" ? "#ef4444" : level === "HIGH" ? "#f97316" : level === "MEDIUM" ? "#f59e0b" : "#10b981";
  return (
    <div className="relative grid size-32 place-items-center">
      <svg viewBox="0 0 110 110" className="size-32 -rotate-90">
        <circle cx="55" cy="55" r={radius} stroke="hsl(var(--border))" strokeWidth="7" fill="none" />
        <circle
          cx="55"
          cy="55"
          r={radius}
          stroke={color}
          strokeWidth="7"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-2xl font-semibold tabular-nums">{Math.round(score)}</p>
        <p className={cn("text-[10px] font-semibold uppercase tracking-wider", theme.text)}>{level}</p>
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-xs font-medium">{value}</span>
    </div>
  );
}

export function AnalysisResult({ analysis, onReset }: { analysis: Analysis; onReset?: () => void }) {
  const [downloading, setDownloading] = useState(false);
  const [creatingIncident, setCreatingIncident] = useState(false);
  const theme = riskTheme(analysis.risk_level);
  const isDemo = Boolean(analysis.meta?.demo_data);
  const languageName = analysis.meta?.language_name ? String(analysis.meta.language_name) : null;
  const text = analysis.analysis_type === "audio" ? analysis.transcript : analysis.content;
  const components = (analysis.meta?.components || {}) as Record<string, number | null>;
  const limitations = (analysis.meta?.limitations as string[] | undefined) || [];
  const urlMeta = analysis.meta as Record<string, unknown>;

  const handleCreateIncident = async () => {
    setCreatingIncident(true);
    try {
      await api.incidents.create({
        title: `${analysis.risk_level} ${typeLabel(analysis.analysis_type)} Threat (${categoryLabel(analysis.category)})`,
        description: analysis.explanation,
        severity: analysis.risk_level,
        category: analysis.category || undefined,
        analysis_public_id: analysis.public_id,
      });
      toast.success("Incident created in Incident Management");
    } catch {
      toast.error("Could not create incident");
    } finally {
      setCreatingIncident(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadReport(analysis.public_id);
      toast.success("Report downloaded");
    } catch {
      toast.error("The report could not be downloaded.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={cn("overflow-hidden rounded-2xl border bg-card", theme.border)}>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
          <ScoreRing score={analysis.risk_score} level={analysis.risk_level} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={analysis.risk_level} />
              <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                {typeLabel(analysis.analysis_type)}
              </span>
              {languageName && (
                <span className="rounded-full border border-electric/30 bg-electric/10 px-2 py-0.5 text-[10px] font-medium text-electric">
                  {languageName}
                </span>
              )}
              {isDemo && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  Demonstration data
                </span>
              )}
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold tracking-tight">
              {classificationLabel(analysis.classification)}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{analysis.explanation}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span>Category: <strong className="font-medium text-foreground">{categoryLabel(analysis.category)}</strong></span>
              <span>ID: <span className="font-mono">{analysis.public_id.slice(0, 8)}</span></span>
              <span>{formatDate(analysis.created_at)}</span>
            </div>
          </div>
          <div className="flex shrink-0 gap-2 sm:flex-col">
            <Button size="sm" variant="outline" onClick={handleDownload} disabled={downloading}>
              {downloading ? <Loader2 className="animate-spin" /> : <Download />}
              PDF report
            </Button>
            {analysis.risk_level !== "LOW" && (
              <Button size="sm" variant="outline" onClick={handleCreateIncident} disabled={creatingIncident}>
                {creatingIncident ? <Loader2 className="animate-spin" /> : <ShieldAlert />}
                Create incident
              </Button>
            )}
            {onReset && (
              <Button size="sm" variant="ghost" onClick={onReset}>
                <RotateCcw /> New scan
              </Button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-border border-t border-border/70 sm:grid-cols-3">
          <div className="px-5 py-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Model confidence</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">
              {analysis.model_confidence != null ? `${(analysis.model_confidence * 100).toFixed(1)}%` : "Unavailable"}
            </p>
          </div>
          <div className="px-5 py-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Indicators</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{analysis.indicators.length}</p>
          </div>
          <div className="col-span-2 px-5 py-3 sm:col-span-1">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Assessment confidence</p>
            <p className="mt-0.5 text-sm font-medium capitalize">
              {String(analysis.meta?.assessment_confidence || "—")}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          {text && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                {analysis.analysis_type === "audio" ? <Mic className="size-4 text-violet" /> : <FileText className="size-4 text-electric" />}
                {analysis.analysis_type === "audio" ? "Transcript with evidence" : "Submitted content with evidence"}
              </div>
              <div className="rounded-xl border border-border bg-background/50 p-4">
                <EvidenceText text={text} indicators={analysis.indicators} />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Highlighted words matched a detection rule. Colour shows severity.
              </p>
            </div>
          )}

          {analysis.analysis_type === "url" && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                <Link2 className="size-4 text-electric" /> URL structure
              </div>
              <div className="grid gap-x-6 sm:grid-cols-2">
                <MetaRow label="Host name" value={<span className="font-mono">{String(urlMeta.hostname || "—")}</span>} />
                <MetaRow label="Registered domain" value={<span className="font-mono">{String(urlMeta.registered_domain || "—")}</span>} />
                <MetaRow label="Scheme" value={String(urlMeta.scheme || "—").toUpperCase()} />
                <MetaRow label="HTTPS" value={urlMeta.is_https ? "Yes" : "No"} />
                <MetaRow label="Valid URL" value={urlMeta.url_valid ? "Yes" : "No"} />
                <MetaRow
                  label="Reputation"
                  value={String((urlMeta.reputation as { verdict?: string })?.verdict || "unknown")}
                />
              </div>
              <p className="mt-3 break-all rounded-lg border border-border bg-background/60 px-3 py-2 font-mono text-xs">
                {analysis.content}
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                The link was not opened. Only its structure was analysed.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <ShieldAlert className="size-4 text-amber-400" /> Detected indicators
            </div>
            {analysis.indicators.length ? (
              <div className="space-y-2.5">
                {analysis.indicators.map((indicator) => {
                  const tone = riskTheme(indicator.severity.toUpperCase());
                  return (
                    <div key={indicator.id} className="rounded-xl border border-border/70 bg-background/40 p-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {indicator.rule_id}
                        </span>
                        <span className={cn("text-[10px] font-semibold uppercase tracking-wider", tone.text)}>
                          {indicator.severity}
                        </span>
                        <span className="text-[10px] text-muted-foreground">· {categoryLabel(indicator.indicator_type)}</span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{indicator.explanation}</p>
                      {indicator.evidence && (
                        <p className="mt-2 rounded-lg bg-red-500/5 px-2.5 py-1.5 text-xs text-foreground/85">
                          &ldquo;{indicator.evidence}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No specific rule matched. The result comes from the statistical model only.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-safe/25 bg-safe/5 p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-safe">
              <CheckCircle2 className="size-4" /> Recommended actions
            </div>
            <ul className="space-y-2.5">
              {analysis.recommendations.map((item) => (
                <li key={item} className="flex gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-safe" />
                  {item}
                </li>
              ))}
            </ul>
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-block text-xs font-medium text-electric hover:underline"
            >
              Report fraud at cybercrime.gov.in · 1930
            </a>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-violet" /> How the score was built
            </div>
            <div className="space-y-3">
              {[
                { key: "ml", label: "Model signal" },
                { key: "rules", label: "Rule evidence" },
                { key: "url", label: "URL structure" },
              ].map((component) => {
                const value = components[component.key];
                return (
                  <div key={component.key}>
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>{component.label}</span>
                      <span>{value == null ? "Not used" : `${Math.round(value)} / 100`}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-electric to-violet"
                        style={{ width: `${value == null ? 0 : Math.min(100, value)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 text-[11px] text-muted-foreground">
              <p>Model: <span className="text-foreground">{analysis.model_version || "rules only"}</span></p>
              <p>Confidence is a calibrated model score, not a probability of financial loss.</p>
            </div>
          </div>

          <details className="group rounded-2xl border border-border bg-card p-5" open>
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              <span className="flex items-center gap-2"><Info className="size-4 text-muted-foreground" /> Limitations</span>
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 space-y-2">
              {(limitations.length
                ? limitations
                : ["This is a risk assessment, not a guarantee. Some scams will not be detected."]
              ).map((item) => (
                <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-muted-foreground">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                  {item}
                </li>
              ))}
            </ul>
          </details>

          <div className="rounded-2xl border border-border bg-card p-4 text-center">
            <Link href={`/dashboard/history/${analysis.public_id}`} className="text-xs text-electric hover:underline">
              Open saved analysis
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
