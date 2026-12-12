"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Bot, Cpu, Lock, ScanLine, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

const ShieldCanvas = dynamic(() => import("@/components/shield-canvas"), {
  ssr: false,
  loading: () => <ShieldFallback />,
});

function ShieldFallback() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="relative grid size-56 place-items-center rounded-[42%] border border-electric/25 bg-gradient-to-br from-electric/10 to-violet/10">
        <ShieldCheck className="size-24 text-electric/80" strokeWidth={1.2} />
        <span className="absolute inset-0 rounded-[42%] border border-electric/20 animate-pulse-ring" />
      </div>
    </div>
  );
}

function ShieldVisual() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    setEnabled(isDesktop && !reduce);
  }, []);
  if (!enabled) return <ShieldFallback />;
  return <ShieldCanvas />;
}

const badges = [
  { icon: Cpu, label: "Local CPU inference" },
  { icon: Bot, label: "Explainable ML + rules" },
  { icon: Lock, label: "Your data stays yours" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 sm:pt-32 lg:pt-36">
      <div className="absolute inset-0 hero-glow" aria-hidden />
      <div className="absolute inset-0 grid-bg" aria-hidden />
      <div className="container-page relative">
        <div className="grid items-center gap-10 pb-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6 lg:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-electric/25 bg-electric/10 px-3 py-1 text-xs font-medium text-electric">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-electric opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-electric" />
              </span>
              Multimodal fraud detection · Messages · Voice · Links
            </div>
            <h1 className="font-display text-[2.45rem] font-semibold leading-[1.06] tracking-tight sm:text-6xl lg:text-[3.9rem]">
              Your Digital World.
              <br />
              <span className="text-gradient">Protected by Intelligence.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Detect suspicious messages, identify fraudulent callers, analyze phishing emails, and
              stay ahead of digital scams with AI-powered security intelligence across Web, PWA,
              and native Android.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="group">
                <Link href="/register">
                  Get Protected
                  <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#mobile-download">
                  Download Android App
                </a>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link href="/how-it-works">
                  <ScanLine />
                  Explore Technology
                </Link>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link href="/dashboard/mobile-events">
                  View Live Demo
                </Link>
              </Button>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-5 gap-y-2">
              {badges.map(({ icon: Icon, label }) => (
                <span key={label} className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
                  <Icon className="size-4 text-electric" />
                  {label}
                </span>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="relative h-[340px] w-full sm:h-[440px] lg:h-[540px]"
          >
            <div className="absolute inset-0 rounded-[2.4rem] border border-border/50 bg-gradient-to-b from-card/40 to-transparent" />
            <ShieldVisual />
            <div className="glass absolute bottom-5 left-4 rounded-xl px-3.5 py-2.5 text-xs shadow-card sm:left-8">
              <div className="flex items-center gap-2 font-medium">
                <ShieldCheck className="size-4 text-safe" />
                OTP request blocked
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Evidence · &quot;share the OTP&quot;</p>
            </div>
            <div className="glass absolute right-3 top-6 rounded-xl px-3.5 py-2.5 text-xs shadow-card sm:right-6">
              <div className="flex items-center gap-2 font-medium">
                <span className="size-2 rounded-full bg-danger" />
                Critical risk detected
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">KYC fraud pattern · score 84</p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
