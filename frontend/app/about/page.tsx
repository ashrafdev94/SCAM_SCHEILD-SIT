import Link from "next/link";
import { ArrowRight, BookOpen, Cpu, Fingerprint, Lock, ShieldCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

const principles = [
  {
    icon: Fingerprint,
    title: "Explain, do not just accuse",
    text: "Every flag carries a rule ID, the exact evidence span and a plain-language reason. A single keyword never decides the result.",
  },
  {
    icon: Cpu,
    title: "Real models, honest metrics",
    text: "The classifier is trained on a public benchmark plus a small reviewed Indian set. Accuracy, precision, recall, false-positive rate and false-negative rate are measured on a held-out split.",
  },
  {
    icon: Lock,
    title: "Private by architecture",
    text: "No paid LLM is used. Audio is transcribed in a temporary file and deleted. Sessions use HTTP-only cookies, Argon2id hashing and CSRF checks.",
  },
  {
    icon: TriangleAlert,
    title: "Say what we cannot do",
    text: "A risk score is not proof. We do not claim emotion detection, voice identity verification or guaranteed scam detection.",
  },
];

export default function AboutPage() {
  return (
    <>
      <SiteNav />
      <main className="pt-28 sm:pt-32">
        <section className="container-page pb-16">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-electric">About ScamShield AI</p>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Intelligence that protects. <span className="text-gradient">Security that empowers.</span>
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              ScamShield AI is a multimodal digital fraud detection platform for Indian banking
              customers, UPI users, students, senior citizens and small businesses. It checks
              suspicious messages, call recordings and links, then explains the risk in terms a
              person can act on.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/register">Create an account <ArrowRight /></Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/how-it-works"><BookOpen /> Read the method</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-ink-850/30 py-16">
          <div className="container-page">
            <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight">Why this exists</h2>
                <div className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">
                  <p>
                    Banking fraud in India often arrives as a normal-looking SMS or an urgent
                    phone call. The attacker does not hack the bank. They persuade the customer to
                    share an OTP, approve a UPI collect request, install a screen-sharing app or
                    open a lookalike link.
                  </p>
                  <p>
                    Most tools answer with a single label. A person under pressure needs more:
                    which words are dangerous, why the link is suspicious, what to do next, and
                    what the tool cannot see.
                  </p>
                  <p>
                    ScamShield combines a trained text classifier with a modular rule engine, URL
                    structure analysis and a central risk engine. The result is a score, evidence
                    and a safe next step — not a promise.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {principles.map((item) => (
                  <div key={item.title} className="rounded-2xl border border-border bg-card p-5">
                    <div className="mb-3 grid size-9 place-items-center rounded-lg bg-electric/10 text-electric">
                      <item.icon className="size-4" />
                    </div>
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="container-page py-16">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">Who it is for</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                The initial rule library and curated data focus on Indian financial fraud. The
                architecture is language- and market-neutral so additional regions and languages
                can be added without rewriting the product.
              </p>
              <ul className="mt-5 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                {["Banking customers", "UPI users", "Students", "Senior citizens", "Small businesses", "General internet users"].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-safe" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div id="terms" className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-lg font-semibold">Terms, privacy and limits</h2>
              <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-muted-foreground">
                <p>
                  ScamShield stores the analyses you create so that you can review them. Text and
                  transcripts are kept in your account until you delete them or delete the account.
                  Uploaded audio files are deleted after transcription.
                </p>
                <p>
                  Do not submit another person&apos;s private message or recording without their
                  permission. Do not submit OTPs or passwords. Redact sensitive identifiers when
                  possible.
                </p>
                <p>
                  Risk scores are heuristic and statistical assessments. They are not legal advice,
                  financial advice or a guarantee. False positives and false negatives are expected.
                  Always verify through official channels.
                </p>
                <p>
                  For fraud in India, call your bank using its official number, report at{" "}
                  <a href="https://cybercrime.gov.in/" className="text-electric hover:underline" target="_blank" rel="noreferrer">
                    cybercrime.gov.in
                  </a>{" "}
                  and call the national helpline <a href="tel:1930" className="text-electric hover:underline">1930</a>.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
