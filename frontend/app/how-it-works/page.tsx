import Link from "next/link";
import { ArrowRight, AudioLines, Braces, CheckCircle2, FileSearch, Gauge, Link2, MessageSquare, ShieldCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

const stages = [
  {
    icon: MessageSquare,
    title: "1 · Input and validation",
    text: "Text is limited to 5,000 characters. Audio must be WAV, MP3 or M4A, under 25 MB and under 5 minutes, with a valid file signature. URLs are parsed, never fetched.",
  },
  {
    icon: Braces,
    title: "2 · Preprocessing",
    text: "Unicode is normalised. URLs, emails and long numbers become generic tokens. The original text is preserved separately so evidence highlighting is exact.",
  },
  {
    icon: FileSearch,
    title: "3 · Hybrid detection",
    text: "A TF-IDF + calibrated linear SVM estimates scam likelihood. In parallel, 20 rules look for OTP requests, UPI PIN traps, KYC pressure, remote access and more.",
  },
  {
    icon: Gauge,
    title: "4 · Central risk engine",
    text: "Available signals are combined with configurable weights. Missing components are renormalised, never treated as zero. Critical rules set a floor. Weak single matches are capped.",
  },
  {
    icon: ShieldCheck,
    title: "5 · Explanation and action",
    text: "You see the category, risk band, exact evidence, plain-language reason, recommended actions and limitations. Reports can be exported as PDF.",
  },
];

const bands = [
  { label: "LOW", range: "0 – 24", color: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5", text: "No strong indicators. Still verify through official channels." },
  { label: "MEDIUM", range: "25 – 49", color: "text-amber-400 border-amber-500/30 bg-amber-500/5", text: "Some warning signs. Do not act until you verify the sender." },
  { label: "HIGH", range: "50 – 74", color: "text-orange-400 border-orange-500/30 bg-orange-500/5", text: "Strong indicators of fraud. Do not pay, click or share details." },
  { label: "CRITICAL", range: "75 – 100", color: "text-red-400 border-red-500/30 bg-red-500/5", text: "Multiple severe indicators. Stop the interaction and report it." },
];

export default function HowItWorksPage() {
  return (
    <>
      <SiteNav />
      <main className="pt-28 sm:pt-32">
        <section className="container-page pb-14 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-electric">Method</p>
          <h1 className="mx-auto mt-4 max-w-3xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            A detection pipeline you can <span className="text-gradient">audit.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            ScamShield separates classification, rules, risk scoring and explanation. Each stage
            can be tested on its own, and the final report shows its parts.
          </p>
        </section>

        <section className="container-page">
          <div className="grid gap-4 lg:grid-cols-5">
            {stages.map((stage) => (
              <div key={stage.title} className="rounded-2xl border border-border bg-card p-5">
                <div className="mb-3 grid size-9 place-items-center rounded-lg bg-electric/10 text-electric">
                  <stage.icon className="size-4" />
                </div>
                <h2 className="text-sm font-semibold">{stage.title}</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{stage.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="container-page mt-16 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2">
              <AudioLines className="size-5 text-violet" />
              <h2 className="font-display text-lg font-semibold">Voice analysis</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Faster-Whisper runs on the server CPU. The default model is small for speed and can be
              configured. The transcript is passed to the same text pipeline, so the evidence
              highlighting works the same way.
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-muted-foreground">
              {[
                "Audio is deleted after transcription",
                "Language is reported with a confidence estimate",
                "Transcription errors can affect detection — this is shown with every result",
                "No emotion or identity claim is made",
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-safe" /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2">
              <Link2 className="size-5 text-electric" />
              <h2 className="font-display text-lg font-semibold">URL analysis</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The scanner parses the URL offline. It checks the scheme, host, registered domain,
              punycode, IP hosts, shorteners, unusual TLDs, brand lookalikes, path words, query
              shape and executable downloads.
            </p>
            <ul className="mt-4 space-y-2 text-[13px] text-muted-foreground">
              {[
                "The link is never opened or fetched (SSRF-safe)",
                "Reputation providers are optional and pluggable",
                "An unusual URL is not automatically called malicious",
                "Limitations are shown because live content is not checked",
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-safe" /> {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="container-page mt-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight">Risk bands</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Bands are configurable and should be re-evaluated against validation data as the rule
            library and dataset change. They describe the strength of evidence, not the probability
            of losing money.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {bands.map((band) => (
              <div key={band.label} className={`rounded-xl border p-4 ${band.color}`}>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold">{band.label}</span>
                  <span className="font-mono text-[11px] opacity-80">{band.range}</span>
                </div>
                <p className="mt-2 text-[15px] font-medium text-foreground">{band.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="container-page mt-16">
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-400">
              <TriangleAlert className="size-4" /> Limitations you should know
            </div>
            <div className="mt-3 grid gap-3 text-[13px] leading-relaxed text-muted-foreground sm:grid-cols-2">
              <p>The model is trained on public English SMS spam plus a small curated Indian set. It does not represent every Indian financial scam.</p>
              <p>Speech-to-text can miss words, especially in noisy calls or code-mixed speech.</p>
              <p>The URL scanner checks structure only. A safe-looking URL can still host fraud, and a flagged domain can be legitimate.</p>
              <p>ScamShield never asks for your OTP, PIN or password. Do not trust any message that claims otherwise.</p>
            </div>
          </div>
        </section>

        <section className="container-page py-16 text-center">
          <h2 className="font-display text-2xl font-semibold tracking-tight">Check something suspicious now.</h2>
          <p className="mt-2 text-sm text-muted-foreground">Free to try in the local demo deployment.</p>
          <Button asChild size="lg" className="mt-5">
            <Link href="/register">Start protecting yourself <ArrowRight /></Link>
          </Button>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
