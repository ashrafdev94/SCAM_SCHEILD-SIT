"use client";

import { useState } from "react";
import { ClipboardPaste, Eraser, Loader2, MessageSquareWarning, ScanLine, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { demoSamples } from "@/lib/demo";
import { cn } from "@/lib/utils";
import type { Analysis } from "@/types";

const MAX_CHARS = 5000;

export default function TextScannerPage() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  const analyze = async () => {
    if (text.trim().length < 3) {
      setError("Enter at least 3 characters.");
      return;
    }
    if (text.length > MAX_CHARS) {
      setError(`Message is too long. Maximum is ${MAX_CHARS} characters.`);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const analysis = await api.analyze.text(text, isDemo);
      setResult(analysis);
      toast.success(`Analysis saved · ${analysis.risk_level} risk`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Analysis failed.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const paste = async () => {
    try {
      const clipboard = await navigator.clipboard.readText();
      setText(clipboard.slice(0, MAX_CHARS));
      toast.success("Pasted from clipboard");
    } catch {
      toast.error("Clipboard access was denied. Paste with Ctrl+V.");
    }
  };

  const loadSample = (sample: (typeof demoSamples.text)[number]) => {
    setText(sample.text);
    setIsDemo(true);
    setResult(null);
    setError(null);
  };

  if (result) {
    return (
      <div>
        <PageHeader
          eyebrow="Text scanner"
          title="Analysis result"
          description="Saved to your history. Review the evidence and recommended actions."
        />
        <AnalysisResult analysis={result} onReset={() => setResult(null)} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Text scanner"
        title="Check a suspicious message"
        description="Paste an SMS, WhatsApp message, email or call script. The model and rule engine run together, and every flag is explained."
      />

      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.55fr]">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="message" className="flex items-center gap-2 text-sm font-medium">
              <MessageSquareWarning className="size-4 text-electric" /> Message content
            </label>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={paste}>
                <ClipboardPaste /> Paste
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => { setText(""); setError(null); }}>
                <Eraser /> Clear
              </Button>
            </div>
          </div>
          <Textarea
            id="message"
            value={text}
            onChange={(event) => {
              setText(event.target.value.slice(0, MAX_CHARS));
              setError(null);
              setIsDemo(false);
            }}
            placeholder="Example: Dear customer, your account will be blocked. Complete KYC now at …"
            className="min-h-[300px] text-[13.5px] leading-6"
            maxLength={MAX_CHARS}
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{isDemo ? "Demo sample loaded — the result will be labelled as demonstration data." : "Do not paste OTPs, PINs or passwords."}</span>
            <span className={cn(text.length > MAX_CHARS * 0.95 && "text-amber-400")}>{text.length} / {MAX_CHARS}</span>
          </div>
          {error && (
            <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={analyze} disabled={loading || !text.trim()}>
              {loading ? <Loader2 className="animate-spin" /> : <ScanLine />}
              {loading ? "Analysing…" : "Analyse message"}
            </Button>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-safe" /> Private to your account
            </span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Demo samples</h2>
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                Demonstration
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              Sample messages for a presentation. Results are labelled as demonstration data.
            </p>
            <div className="mt-3 space-y-1.5">
              {demoSamples.text.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => loadSample(sample)}
                  className="w-full rounded-lg border border-border/70 px-3 py-2 text-left text-xs transition-colors hover:border-electric/40 hover:bg-accent/40"
                >
                  <span className="font-medium">{sample.label}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{sample.text}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">What is checked</h2>
            <ul className="mt-3 space-y-2 text-[12px] text-muted-foreground">
              {[
                "OTP, PIN and verification-code requests",
                "Bank impersonation and KYC pressure",
                "UPI collect traps and refund links",
                "Urgency, secrecy and remote access",
                "Rewards, jobs, courier and investment fraud",
                "Link structure and suspicious domains",
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-electric" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
              A single keyword does not decide the result. Negated warnings such as &quot;never share
              your OTP&quot; are handled explicitly.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
