"use client";

import { useState } from "react";
import { Link2, Loader2, ScanSearch, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { demoSamples } from "@/lib/demo";
import type { Analysis } from "@/types";

export default function UrlScannerPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  const analyze = async () => {
    if (!url.trim()) {
      setError("Enter a URL to analyse.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const analysis = await api.analyze.url(url.trim(), isDemo);
      setResult(analysis);
      toast.success(`URL analysis saved · ${analysis.risk_level} risk`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "URL analysis failed.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div>
        <PageHeader
          eyebrow="URL scanner"
          title="URL analysis result"
          description="Structural analysis only. The link was never opened or fetched."
        />
        <AnalysisResult analysis={result} onReset={() => { setResult(null); setUrl(""); setIsDemo(false); }} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="URL scanner"
        title="Inspect a link before you open it"
        description="Paste a link from a message, email or social post. ScamShield checks its structure and reputation signals without visiting the site."
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <label htmlFor="url" className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Link2 className="size-4 text-electric" /> URL
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="url"
                value={url}
                onChange={(event) => { setUrl(event.target.value); setError(null); setIsDemo(false); }}
                onKeyDown={(event) => { if (event.key === "Enter") void analyze(); }}
                placeholder="https://example.com/kyc/verify"
                autoComplete="off"
                spellCheck={false}
                className="font-mono text-[13px]"
              />
              <Button onClick={analyze} disabled={loading || !url.trim()} className="shrink-0">
                {loading ? <Loader2 className="animate-spin" /> : <ScanSearch />}
                {loading ? "Analysing…" : "Analyse URL"}
              </Button>
            </div>
            {isDemo && (
              <p className="mt-2 text-[11px] text-amber-400">
                Demonstration sample selected. The saved result will be labelled.
              </p>
            )}
            {error && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</div>
            )}
            <div className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-safe" />
              The server does not fetch submitted URLs. This blocks SSRF attacks.
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Demo links</h2>
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Demonstration
              </span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {demoSamples.url.map((sample) => (
                <button
                  key={sample.url}
                  type="button"
                  onClick={() => { setUrl(sample.url); setIsDemo(true); setError(null); }}
                  className="rounded-lg border border-border/70 px-3 py-2.5 text-left transition-colors hover:border-electric/40 hover:bg-accent/40"
                >
                  <span className="text-xs font-medium">{sample.label}</span>
                  <span className="mt-0.5 block truncate font-mono text-[10.5px] text-muted-foreground">{sample.url}</span>
                  <span className="mt-1 inline-block text-[10px] text-muted-foreground/80">{sample.category}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              These are controlled test URLs for a presentation. They are not live threat intelligence.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">What is checked</h2>
            <ul className="mt-3 space-y-2 text-[12px] text-muted-foreground">
              {[
                "URL syntax, scheme and hostname",
                "IP hosts, punycode and non-ASCII hosts",
                "Lookalike brand names and hyphens",
                "Shorteners and unusual TLDs",
                "Sensitive path words (login, KYC, refund)",
                "Executable and APK downloads",
                "Query length and heavy encoding",
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-electric" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-amber-400">
              <TriangleAlert className="size-4" /> Read the limits
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              The scanner cannot see page content, live certificates or external reputation unless
              a provider is configured. A low score is not a safety guarantee. Official domains can
              host malicious redirects, and flagged domains can be legitimate.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
