"use client";

import { useState } from "react";
import { BookOpen, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck, Smartphone, Wifi } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";

const lessons = [
  {
    id: "basics",
    icon: ShieldCheck,
    title: "The four habits that stop most scams",
    time: "4 min",
    points: [
      "Slow down when a message creates urgency.",
      "Never share an OTP, PIN or password.",
      "Open the official app instead of a message link.",
      "Verify the sender using a number or address you find yourself.",
    ],
  },
  {
    id: "passwords",
    icon: Lock,
    title: "Passwords and account hygiene",
    time: "5 min",
    points: [
      "Use a different password for banking and email.",
      "Use a password manager if possible.",
      "Turn on two-factor authentication, preferably an authenticator app.",
      "Change a password immediately if you entered it after following a link.",
    ],
  },
  {
    id: "upi",
    icon: Smartphone,
    title: "UPI safety in one minute",
    time: "3 min",
    points: [
      "A UPI PIN sends money. It never receives money.",
      "Read the payee name on every request.",
      "Reject unknown collect requests without replying.",
      "Never scan a QR code to receive a payment.",
    ],
  },
  {
    id: "links",
    icon: Wifi,
    title: "How to read a link",
    time: "4 min",
    points: [
      "Read the domain from right to left, just before the first slash.",
      "A brand name in the subdomain does not make a site official.",
      "Be careful with shorteners, unusual TLDs and IP-address hosts.",
      "Type the official address yourself when in doubt.",
    ],
  },
  {
    id: "email",
    icon: Mail,
    title: "Phishing emails and messages",
    time: "4 min",
    points: [
      "Check the actual sender address, not the display name.",
      "Hover over a link to see the destination on desktop.",
      "Be wary of unexpected attachments and invoices.",
      "Report the message to your bank and delete it.",
    ],
  },
  {
    id: "recovery",
    icon: KeyRound,
    title: "What to do after a mistake",
    time: "4 min",
    points: [
      "Call your bank's official number and ask to block the card or account.",
      "Report at cybercrime.gov.in and call 1930.",
      "Change passwords from a clean device.",
      "Keep evidence: messages, numbers, screenshots and transaction IDs.",
    ],
  },
];

const checklist = [
  "My banking app has a strong, unique password.",
  "Two-factor authentication is on for email and banking.",
  "I know I should never share an OTP, even with 'bank staff'.",
  "I check the domain before I log in.",
  "I have my bank's official helpline saved.",
  "I know about cybercrime.gov.in and 1930.",
  "I have warned at least one family member about UPI PIN scams.",
];

export default function EducationPage() {
  const [checked, setChecked] = useState<number[]>([]);
  const [open, setOpen] = useState("basics");

  const toggle = (index: number) =>
    setChecked((current) => (current.includes(index) ? current.filter((item) => item !== index) : [...current, index]));

  return (
    <div>
      <PageHeader
        eyebrow="Security education"
        title="Small habits, strong defence"
        description="Short, practical lessons for you and your family. No jargon and no fear tactics — just what to do."
      />

      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-2.5">
          {lessons.map((lesson) => {
            const expanded = open === lesson.id;
            return (
              <div key={lesson.id} className={cn("rounded-2xl border bg-card transition-colors", expanded ? "border-electric/35" : "border-border")}>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? "" : lesson.id)}
                  aria-expanded={expanded}
                  className="flex w-full items-center gap-3 p-4 text-left"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-electric/10 text-electric">
                    <lesson.icon className="size-[17px]" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{lesson.title}</span>
                    <span className="text-[11px] text-muted-foreground">{lesson.time} read</span>
                  </span>
                  <BookOpen className={cn("size-4 text-muted-foreground transition-transform", expanded && "rotate-6 text-electric")} />
                </button>
                {expanded && (
                  <ul className="space-y-2 border-t border-border/70 p-4 pt-3">
                    {lesson.points.map((point) => (
                      <li key={point} className="flex gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-safe" />
                        {point}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold">Personal security checklist</h2>
            <p className="mt-1 text-[11px] text-muted-foreground">Local to this browser. Nothing is sent to the server.</p>
            <div className="mt-3 space-y-2">
              {checklist.map((item, index) => (
                <label key={item} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/60 p-2.5 text-[12px] leading-relaxed text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={checked.includes(index)}
                    onChange={() => toggle(index)}
                    className="mt-0.5 size-3.5 shrink-0 rounded border-input accent-blue-600"
                  />
                  {item}
                </label>
              ))}
            </div>
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-gradient-to-r from-safe to-emerald-400 transition-all" style={{ width: `${(checked.length / checklist.length) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">{checked.length} of {checklist.length} completed</p>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5">
            <h2 className="text-sm font-semibold text-amber-400">Share this with family</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              Senior citizens and first-time UPI users are common targets. Tell them:
            </p>
            <ul className="mt-2 space-y-1.5 text-[12px] text-muted-foreground">
              <li>• No bank will ask for an OTP or PIN.</li>
              <li>• Do not install AnyDesk for a caller.</li>
              <li>• Do not approve a UPI request you did not create.</li>
              <li>• Call 1930 if money is taken.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
