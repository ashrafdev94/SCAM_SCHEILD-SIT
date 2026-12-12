"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  BadgeCheck,
  Briefcase,
  ChevronDown,
  Gift,
  Landmark,
  Laptop,
  Package,
  PhoneOff,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";

type Topic = {
  id: string;
  title: string;
  icon: typeof PhoneOff;
  summary: string;
  example: string;
  signs: string[];
  prevention: string[];
};

const topics: Topic[] = [
  {
    id: "otp",
    title: "OTP theft",
    icon: PhoneOff,
    summary:
      "The attacker pretends to be a bank officer, delivery agent or government official and asks you to read out or forward a one-time password.",
    example:
      "“Sir, I am from your bank. Your account is under verification. Please share the six-digit OTP so the transaction can be cancelled.”",
    signs: ["Request to share, read or forward an OTP", "A reason that creates panic", "Asks you to stay on the call", "Caller ID looks like a bank but is not verified"],
    prevention: ["Never share an OTP with anyone", "Banks do not ask for OTPs on calls", "End the call and dial the number on your card", "Report the number as spam"],
  },
  {
    id: "upi",
    title: "UPI payment fraud",
    icon: Banknote,
    summary:
      "A collect request or QR code is disguised as a way to receive money. Entering the UPI PIN actually sends money out.",
    example:
      "“You have received Rs 9,999. Approve the request and enter your UPI PIN to receive the money.”",
    signs: ["Requests to enter a PIN to receive money", "Refund or cashback linked to a collect request", "Unknown person sends a request", "Pressure to approve quickly"],
    prevention: ["A UPI PIN only sends money, never receives it", "Read the payee name before approving", "Reject unexpected collect requests", "Never scan a QR to receive a payment"],
  },
  {
    id: "kyc",
    title: "Fake KYC",
    icon: BadgeCheck,
    summary:
      "A message claims your KYC or PAN is expired and threatens to block the account. The link leads to a fake bank page that steals credentials.",
    example:
      "“Your account will be blocked today. Complete KYC immediately at http://sbi-kyc-verify.top/update.”",
    signs: ["Fake deadline such as 'today' or '24 hours'", "Link with a bank name and an unusual domain", "Asks for Aadhaar, PAN, card or net-banking data", "Tiny URL or shortener"],
    prevention: ["Open the bank app directly", "Type the official website address yourself", "Visit a branch for KYC", "Check the domain carefully before entering anything"],
  },
  {
    id: "phishing",
    title: "Phishing links",
    icon: Laptop,
    summary:
      "Lookalike domains copy a bank, marketplace or government portal to collect passwords, card data and OTPs.",
    example:
      "“Your net banking is locked. Click http://hdfc-netbanking-login.xyz and enter your ID and password.”",
    signs: ["Brand name inside an unusual domain", "Hyphens, digits or unusual TLDs", "Login pages reached from a message", "Urgent security warning"],
    prevention: ["Never log in through a message link", "Use a password manager and check the domain", "Turn on two-factor authentication", "Report the link to the brand"],
  },
  {
    id: "support",
    title: "Fake customer support",
    icon: ShieldAlert,
    summary:
      "A search result or social post gives a fake support number. The 'agent' asks for remote access or payment to fix a problem.",
    example:
      "“Microsoft support: your device is infected. Call this number and allow remote access so we can clean it.”",
    signs: ["Unsolicited call about a virus or refund", "Asks to install AnyDesk or TeamViewer", "Asks for card details or gift cards", "Creates urgency and secrecy"],
    prevention: ["Contact support only through the official app or website", "Never install remote-access apps for a caller", "Never pay with gift cards", "Disconnect and call the official number"],
  },
  {
    id: "remote",
    title: "Remote access scams",
    icon: Users,
    summary:
      "The fraudster gains control of your phone or computer, watches you log in, and moves money from your account.",
    example:
      "“Install AnyDesk and share the nine-digit code so I can reverse the wrong transfer into your account.”",
    signs: ["Remote-access app request", "Screen-sharing during banking", "A 'refund' that needs your app", "Asks you to hide the screen or use earphones"],
    prevention: ["Never install remote software for an unknown caller", "If installed, disconnect and uninstall it", "Call your bank from another phone", "Change banking passwords afterwards"],
  },
  {
    id: "investment",
    title: "Investment fraud",
    icon: TrendingUp,
    summary:
      "A Telegram or WhatsApp group promises guaranteed high returns. Early withdrawals work, then a large deposit is locked.",
    example:
      "“Join our VIP group. Guaranteed 30% daily returns in crypto. Minimum deposit Rs 5,000. Risk free.”",
    signs: ["Guaranteed or fixed returns", "Pressure to deposit quickly", "Unregistered app or personal account", "Small profits shown to build trust"],
    prevention: ["Check SEBI registration", "Avoid guaranteed-return claims", "Never send money to a personal account", "Verify the platform independently"],
  },
  {
    id: "job",
    title: "Job fraud",
    icon: Briefcase,
    summary:
      "Fake work-from-home offers ask for a registration or training fee, or turn you into a money mule.",
    example:
      "“Amazon work from home job. Earn Rs 3,000 daily. Pay a one-time registration fee of Rs 499.”",
    signs: ["A fee to get a job", "Hiring only on Telegram or WhatsApp", "No interview or written offer", "Asks for your bank account or to receive money for others"],
    prevention: ["Never pay for a job", "Verify the recruiter on the company website", "Do not let anyone use your bank account", "Check the email domain"],
  },
  {
    id: "government",
    title: "Government impersonation",
    icon: Landmark,
    summary:
      "A fake police, CBI, TRAI or income-tax notice threatens arrest or disconnection unless you pay immediately.",
    example:
      "“This is cyber police. A case is registered against you. Pay Rs 20,000 to close the FIR. Do not tell anyone.”",
    signs: ["Threat of arrest or disconnection", "Payment requested by message or UPI", "Secrecy demand", "Fake notice with spelling errors"],
    prevention: ["Government agencies do not demand instant payment", "Verify on the official portal", "Talk to a family member", "Report to the police and cybercrime portal"],
  },
  {
    id: "courier",
    title: "Courier scams",
    icon: Package,
    summary:
      "A fake parcel or customs message asks for a small fee or personal data. The link may install malware.",
    example:
      "“India Post: your parcel is held at customs. Pay a clearance fee of Rs 1,250 at http://indiapost-clear.top/pay.”",
    signs: ["Unexpected parcel message", "Small fee to release a package", "Link to a non-official domain", "Threat of police action"],
    prevention: ["Track only on the official courier site", "Never pay a link fee", "Verify your order in the shopping app", "Do not install APK files sent by message"],
  },
  {
    id: "rewards",
    title: "Lottery and rewards",
    icon: Gift,
    summary:
      "A message says you won a prize or have expiring reward points. You must pay a fee or enter card details to claim it.",
    example:
      "“Congratulations! Your number won Rs 25,00,000. Pay a processing fee of Rs 6,500 to claim the prize.”",
    signs: ["A prize you never entered for", "Advance fee or tax", "Card details needed to 'release' the prize", "Deadline pressure"],
    prevention: ["Never pay to claim a prize", "Do not enter card data on a link", "Redeem rewards only in the official app", "Delete and report the message"],
  },
];

export default function ThreatIntelligencePage() {
  const [open, setOpen] = useState<string | null>("otp");

  return (
    <div>
      <PageHeader
        eyebrow="Threat intelligence"
        title="Know the playbook before it reaches you"
        description="A practical guide to the fraud patterns ScamShield detects. Each card explains the tactic, an example, warning signs and what to do."
      />

      <div className="mb-5 rounded-2xl border border-electric/25 bg-electric/5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <ShieldAlert className="size-5 text-electric" />
          <p className="flex-1 text-[13px] leading-relaxed text-muted-foreground">
            Report cyber fraud in India at{" "}
            <a href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer" className="font-medium text-electric hover:underline">
              cybercrime.gov.in
            </a>{" "}
            or call the national helpline <a href="tel:1930" className="font-medium text-electric hover:underline">1930</a>.
            Also contact your bank through an official channel. ScamShield cannot recover money.
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        {topics.map((topic) => {
          const expanded = open === topic.id;
          return (
            <div key={topic.id} className={cn("overflow-hidden rounded-2xl border bg-card transition-colors", expanded ? "border-electric/35" : "border-border")}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : topic.id)}
                aria-expanded={expanded}
                className="flex w-full items-center gap-3 p-4 text-left sm:p-5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet/10 text-violet">
                  <topic.icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[15px] font-semibold">{topic.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{topic.summary}</span>
                </span>
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />
              </button>
              {expanded && (
                <div className="grid gap-5 border-t border-border/70 p-5 pt-4 lg:grid-cols-2">
                  <div>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">{topic.summary}</p>
                    <div className="mt-3 rounded-xl border border-border bg-background/50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Example message</p>
                      <p className="mt-1.5 text-[12.5px] italic leading-relaxed">{topic.example}</p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                        <AlertTriangle className="size-3.5" /> Warning signs
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[12px] text-muted-foreground">
                        {topic.signs.map((sign) => <li key={sign}>• {sign}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        <BadgeCheck className="size-3.5" /> Prevention
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[12px] text-muted-foreground">
                        {topic.prevention.map((item) => <li key={item}>• {item}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Reporting checklist</h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Act quickly. Early reporting improves the chance of stopping a transaction.
            </p>
          </div>
          <a href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-electric hover:underline">
            Open cybercrime portal <ArrowUpRight className="size-3.5" />
          </a>
        </div>
        <ol className="mt-4 grid gap-2 text-[12px] text-muted-foreground sm:grid-cols-2">
          {[
            "Call your bank's official helpline and ask to freeze the card or account.",
            "Call 1930 and file a complaint on cybercrime.gov.in.",
            "Keep screenshots, the message, the caller number and transaction IDs.",
            "Change your banking passwords from a clean device.",
            "If you installed a remote app, uninstall it and check for unknown apps.",
            "Warn family members, especially if they share the same account details.",
          ].map((step, index) => (
            <li key={step} className="flex gap-2.5 rounded-lg border border-border/60 p-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
