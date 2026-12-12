"use client";

import Link from "next/link";
import { RefreshCw, ShieldAlert, WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <div className="panel max-w-md space-y-5 p-8">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
          <WifiOff className="size-7" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-semibold">You are offline</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            ScamShield AI could not reach the network. AI message, audio, and email analysis requires an active connection to the backend server.
          </p>
        </div>
        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 text-left text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <ShieldAlert className="size-3.5 text-electric" /> Offline Safety Reminder
          </p>
          <p className="mt-1">
            Never share OTPs, UPI PINs, or card CVVs. When back online, verify suspicious links or messages before acting.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={() => window.location.reload()}>
            <RefreshCw /> Retry Connection
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
