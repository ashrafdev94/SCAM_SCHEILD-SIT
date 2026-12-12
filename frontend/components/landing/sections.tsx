"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Braces,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FileAudio,
  Fingerprint,
  Gavel,
  Gift,
  Landmark,
  Link2,
  Lock,
  MessageSquareWarning,
  Package,
  PhoneOff,
  ScanSearch,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  center = true,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  center?: boolean;
}) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-electric">{eyebrow}</p>
      <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
      {description && <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  );
}

const features = [
  {
    icon: MessageSquareWarning,
    title: "Message scanner",
    description:
      "Hybrid detection for OTP theft, fake banking alerts, KYC fraud, UPI requests and social engineering. Each result highlights the exact words that raised the alarm.",
    points: ["ML classification", "Rule evidence with spans", "Hinglish patterns"],
    href: "/dashboard/text-scanner",
  },
  {
    icon: FileAudio,
    title: "Voice scanner",
    description:
      "Upload a scam call recording. Faster-Whisper transcribes it on your server, then the same detection engine analyses the transcript.",
    points: ["CPU-friendly Whisper", "Language detection", "Transcript highlighting"],
    href: "/dashboard/voice-scanner",
  },
  {
    icon: Link2,
    title: "URL scanner",
    description:
      "Inspect a link without opening it. The engine checks host structure, lookalike brands, shorteners, IP hosts, suspicious TLDs and risky paths.",
    points: ["No URL fetching", "SSRF-safe by design", "Evidence explained"],
    href: "/dashboard/url-scanner",
  },
];

export function Features() {
  return (
    <section id="features" className="relative py-20 sm:py-28">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            eyebrow="One shield, three surfaces"
            title={<>Wherever the scam arrives, <span className="text-gradient">we are already there.</span></>}
            description="Scams arrive as text, voice notes and links. ScamShield analyses each surface with a dedicated engine and one shared, explainable risk model."
          />
        </Reveal>
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {features.map((feature, index) => (
            <Reveal key={feature.title} delay={index * 0.08}>
              <div className="group relative h-full overflow-hidden rounded-2xl border border-border bg-card p-6 transition-colors hover:border-electric/40">
                <div className="absolute -right-10 -top-10 size-32 rounded-full bg-electric/10 blur-2xl transition-opacity group-hover:opacity-80" />
                <div className="mb-5 grid size-11 place-items-center rounded-xl border border-electric/25 bg-electric/10 text-electric">
                  <feature.icon className="size-5" />
                </div>
                <h3 className="font-display text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                <ul className="mt-5 space-y-2">
                  {feature.points.map((point) => (
                    <li key={point} className="flex items-center gap-2 text-[13px] text-foreground/85">
                      <CheckCircle2 className="size-3.5 text-safe" />
                      {point}
                    </li>
                  ))}
                </ul>
                <Button asChild variant="ghost" size="sm" className="mt-5 -ml-2 text-electric">
                  <Link href={feature.href}>
                    Try the scanner
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const pipeline = [
  { icon: MessageSquareWarning, title: "Capture", text: "Paste a message, record a call or add a link." },
  { icon: Braces, title: "Normalise", text: "Clean text, decode URLs, prepare audio for speech-to-text." },
  { icon: ScanSearch, title: "Analyse", text: "Calibrated ML classifier and 20+ threat rules run together." },
  { icon: Fingerprint, title: "Corroborate", text: "Independent signals are combined in one explainable risk engine." },
  { icon: ShieldCheck, title: "Act", text: "You get the evidence, the explanation and the next safe step." },
];

export function HowItWorks() {
  return (
    <section className="relative border-y border-border/60 bg-ink-850/30 py-20 sm:py-28">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            eyebrow="How ScamShield works"
            title="Detection you can inspect, not a black box."
            description="Every score is built from pieces you can see: a model estimate, matched rules with exact evidence, URL structure and a transparent combination formula."
          />
        </Reveal>
        <div className="mt-14 grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          {pipeline.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.07}>
              <div className="relative h-full rounded-2xl border border-border bg-card/70 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="grid size-9 place-items-center rounded-lg bg-muted text-electric">
                    <step.icon className="size-4" />
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">0{index + 1}</span>
                </div>
                <h3 className="text-sm font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.1} className="mt-8 text-center">
          <Button asChild variant="outline" size="sm">
            <Link href="/how-it-works">Read the full method <ArrowRight /></Link>
          </Button>
        </Reveal>
      </div>
    </section>
  );
}

const stack = [
  { icon: Braces, label: "TF-IDF features", detail: "Word and character n-grams" },
  { icon: ScanSearch, label: "Calibrated classifier", detail: "Logistic regression vs linear SVM" },
  { icon: ShieldCheck, label: "20+ detection rules", detail: "OTP, UPI, KYC, rewards, remote access" },
  { icon: Fingerprint, label: "Central risk engine", detail: "Configurable weights and bands" },
  { icon: FileAudio, label: "Faster-Whisper", detail: "CPU inference, configurable model size" },
  { icon: Lock, label: "Private by default", detail: "No paid LLM API, no audio stored" },
];

export function Technology() {
  return (
    <section id="technology" className="py-20 sm:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <Reveal>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-violet">Technology</p>
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Classical ML, modern rules and <span className="text-gradient">honest limits.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            ScamShield runs on a CPU-only stack. No paid language model decides your risk score.
            The classifier is trained on a public SMS spam benchmark plus a reviewed Indian scam
            set, then calibrated and evaluated on a held-out test split.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            Model confidence is shown separately from risk. Neither is a probability of financial
            loss, and the product tells you so.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            {["Python · FastAPI", "scikit-learn", "Faster-Whisper", "Next.js", "PostgreSQL-ready"].map((tag) => (
              <span key={tag} className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
                {tag}
              </span>
            ))}
          </div>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2">
          {stack.map((item, index) => (
            <Reveal key={item.label} delay={index * 0.05}>
              <div className="flex h-full gap-3 rounded-xl border border-border bg-card p-4">
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-violet/10 text-violet">
                  <item.icon className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const threats = [
  { icon: PhoneOff, label: "OTP theft" },
  { icon: Landmark, label: "Bank impersonation" },
  { icon: BadgeCheck, label: "KYC fraud" },
  { icon: Banknote, label: "UPI payment fraud" },
  { icon: Gift, label: "Lottery & rewards" },
  { icon: Briefcase, label: "Job fraud" },
  { icon: TrendingUp, label: "Investment fraud" },
  { icon: Gavel, label: "Government impersonation" },
  { icon: Package, label: "Courier scams" },
  { icon: Smartphone, label: "Remote access" },
  { icon: AlertTriangle, label: "Fake customer support" },
  { icon: Users, label: "Social engineering" },
];

export function Threats() {
  return (
    <section id="threats" className="border-y border-border/60 bg-ink-850/30 py-20 sm:py-28">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            eyebrow="Threat coverage"
            title="Built around the scams Indians actually face."
            description="From a fake SBI KYC link to an AnyDesk call from 'customer care', the rule library maps the tactics behind the message."
          />
        </Reveal>
        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {threats.map((threat, index) => (
            <Reveal key={threat.label} delay={(index % 4) * 0.04}>
              <div className="flex items-center gap-3 rounded-xl border border-border bg-card/60 px-4 py-3.5 transition-colors hover:border-violet/40">
                <threat.icon className="size-4 shrink-0 text-violet" />
                <span className="text-sm">{threat.label}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const highlights = [
  { text: "Complete", severity: "critical" },
  { text: "KYC immediately", severity: "critical" },
  { text: "account will be blocked", severity: "high" },
  { text: "sbi-kyc-verify.top", severity: "medium" },
];

export function DemoPreview() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <Reveal>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-electric">Sample analysis</p>
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              See the evidence, not just a verdict.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              A real scan shows the original message with the exact phrases that triggered a rule,
              what each rule means, and what you should do next.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Every indicator has a stable rule ID and a human explanation",
                "The score is a transparent blend, not a hidden model output",
                "Limitations are shown with the result",
              ].map((item) => (
                <li key={item} className="flex gap-2.5 text-sm text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-safe" />
                  {item}
                </li>
              ))}
            </ul>
            <Button asChild className="mt-7" variant="outline">
              <Link href="/register">Run your own scan <ArrowRight /></Link>
            </Button>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="size-2 rounded-full bg-danger" />
                  CRITICAL · 84 / 100
                </div>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  Demonstration data
                </span>
              </div>
              <div className="space-y-5 p-5">
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Submitted message
                  </p>
                  <p className="rounded-xl border border-border bg-background/50 p-4 text-sm leading-7">
                    Dear customer, your SBI account will be{" "}
                    <span className="highlight">blocked</span> today.{" "}
                    <span className="highlight">Complete KYC immediately</span>:{" "}
                    <span className="highlight highlight-medium">sbi-kyc-verify.top</span>
                  </p>
                </div>
                <div className="space-y-2.5">
                  {[
                    ["BANK-KYC-003", "High", "KYC update request with urgency"],
                    ["BANK-SUSPEND-004", "High", "Account suspension threat"],
                    ["LINK-SUSPICIOUS-019", "Medium", "Suspicious domain and sensitive path"],
                  ].map(([id, severity, text]) => (
                    <div key={id} className="flex items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                      <span className="font-mono text-[10px] text-muted-foreground">{id}</span>
                      <span className="text-[13px]">{text}</span>
                      <span className="ml-auto text-[11px] font-medium text-amber-400">{severity}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-safe/25 bg-safe/5 p-3.5 text-[13px] text-muted-foreground">
                  <span className="font-medium text-safe">Next step: </span>
                  Do not use the link. Open your bank app directly and check your KYC status.
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Sample shown for demonstration. It is not live threat data or a real user record.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function PrivacySection() {
  return (
    <section id="privacy" className="border-y border-border/60 bg-ink-850/30 py-20 sm:py-28">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            eyebrow="Privacy and security"
            title="A scam detector should never become the risk."
            description="ScamShield is designed so that your messages and recordings are not a product."
          />
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Lock,
              title: "No external AI provider",
              text: "Detection runs on this server with classical ML. Your content is not sent to a paid LLM API.",
            },
            {
              icon: FileAudio,
              title: "Audio is deleted",
              text: "Uploaded audio is processed in a temporary file and removed. Only the transcript is saved, if you choose to keep the analysis.",
            },
            {
              icon: Fingerprint,
              title: "You stay in control",
              text: "Reports, history and deletion are per account. Sessions use HTTP-only cookies, Argon2id hashing and CSRF protection.",
            },
          ].map((item, index) => (
            <Reveal key={item.title} delay={index * 0.07}>
              <div className="h-full rounded-2xl border border-border bg-card p-6">
                <div className="mb-4 grid size-10 place-items-center rounded-xl bg-safe/10 text-safe">
                  <item.icon className="size-5" />
                </div>
                <h3 className="font-display text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.1}>
          <div className="mt-8 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-[13px] leading-relaxed text-muted-foreground">
            <span className="font-medium text-amber-400">Important: </span>
            ScamShield AI gives a risk assessment, not a guarantee. Never share an OTP, PIN or
            password. If you suspect financial fraud, call your bank through an official number and
            report it at{" "}
            <a href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer" className="text-electric hover:underline">
              cybercrime.gov.in
            </a>{" "}
            or on 1930.
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const faqs = [
  {
    q: "Does ScamShield AI share my messages with an AI company?",
    a: "No. Text classification runs locally on the ScamShield server using scikit-learn models. No paid language-model API is called. Voice transcription runs locally with Faster-Whisper.",
  },
  {
    q: "Is the risk score a probability that I will lose money?",
    a: "No. The risk score is a 0–100 assessment built from calibrated model output, rule evidence and URL structure. It is not a statistical probability of financial loss. The model's confidence is shown separately.",
  },
  {
    q: "Can ScamShield detect every scam?",
    a: "No. Scams change constantly and language is ambiguous. ScamShield reduces risk by showing evidence and safe next steps, but it cannot guarantee detection. Treat a low score as 'no strong indicators found', not as a guarantee of safety.",
  },
  {
    q: "Which languages are supported?",
    a: "The initial model is strongest in English, with curated Hinglish patterns. Whisper can transcribe other languages, but rule coverage is limited and must be validated before you rely on it.",
  },
  {
    q: "What happens to an uploaded call recording?",
    a: "It is written to a temporary folder, transcribed, and deleted. The analysis stores the transcript so you can review the result later. You can delete the analysis at any time.",
  },
  {
    q: "How do I report a financial fraud in India?",
    a: "Call the national cybercrime helpline 1930 and file a complaint at cybercrime.gov.in. Also call your bank through its official number. ScamShield cannot recover money.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="py-20 sm:py-28">
      <div className="container-page max-w-3xl">
        <Reveal>
          <SectionHeading eyebrow="Questions" title="Straight answers." />
        </Reveal>
        <div className="mt-10 space-y-3">
          {faqs.map((faq, index) => (
            <Reveal key={faq.q} delay={index * 0.04}>
              <details className="group rounded-xl border border-border bg-card px-5 py-4 open:border-electric/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
                  {faq.q}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Contact() {
  return (
    <section id="contact" className="border-t border-border/60 bg-ink-950/50 py-20">
      <div className="container-page">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-electric/20 bg-gradient-to-br from-electric/10 via-card to-violet/10 p-8 sm:p-12">
            <div className="absolute -right-20 -top-20 size-60 rounded-full bg-electric/15 blur-3xl" aria-hidden />
            <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-electric">Contact</p>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                  Questions, partnerships or a security report?
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  ScamShield AI is a product prototype. For deployment-specific support, use the
                  contact address configured by your operations team. For an active fraud, contact
                  your bank and the national cybercrime helpline immediately.
                </p>
                <div className="mt-5 flex flex-wrap gap-3 text-sm">
                  <a
                    href="https://cybercrime.gov.in/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-card/70 px-3 py-2 hover:border-electric/40"
                  >
                    <Landmark className="size-4 text-electric" /> cybercrime.gov.in
                  </a>
                  <a href="tel:1930" className="inline-flex items-center gap-2 rounded-lg border border-border bg-card/70 px-3 py-2 hover:border-electric/40">
                    <PhoneOff className="size-4 text-electric" /> Helpline 1930
                  </a>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card/80 p-5">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ShieldCheck className="size-4 text-safe" />
                  Responsible disclosure
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                  Report a vulnerability to the security contact configured in your deployment.
                  Do not include OTPs, PINs or another person&apos;s private data.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-4">
                  <Link href="/about">About the project <ArrowRight /></Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
