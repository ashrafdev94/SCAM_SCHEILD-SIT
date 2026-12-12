"use client";

import { useEffect, useState } from "react";
import { Download, Mail, MessageSquareWarning, PhoneCall, QrCode, ShieldCheck, Smartphone } from "lucide-react";

import { usePWA } from "@/components/providers/pwa-provider";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const channels = [
  {
    icon: MessageSquareWarning,
    title: "SMS Protection",
    desc: "Detects OTP theft, fake KYC alerts, and UPI payment scams when authorized on Android or via shared messages.",
  },
  {
    icon: PhoneCall,
    title: "Call Screening",
    desc: "Android CallScreeningService evaluates caller metadata and known spam indicators without secret recording.",
  },
  {
    icon: Mail,
    title: "Email Protection",
    desc: "Gmail and Outlook read-only OAuth integration inspects headers, Reply-To mismatches, and phishing links.",
  },
  {
    icon: QrCode,
    title: "URL & QR Protection",
    desc: "SSRF-safe structural URL heuristics and local OpenCV QR/UPI URI decoding without fetching untrusted pages.",
  },
];

export function MobilePwaSection() {
  const { promptInstall, isInstalled } = usePWA();
  const [androidInfo, setAndroidInfo] = useState<{
    version_name: string;
    min_android_sdk?: number;
    apk_built?: boolean;
    apk_url?: string | null;
    apk_sha256?: string | null;
    apk_size_bytes?: number | null;
    release_notes: string;
  } | null>(null);

  useEffect(() => {
    api.appVersion
      .get()
      .then((res) => {
        if (res?.versions?.android) {
          setAndroidInfo({ ...res.versions.android, apk_built: res.apk_built });
        }
      })
      .catch(() => {
        // Backend offline during static build or preview
      });
  }, []);

  return (
    <section id="mobile-download" className="border-t border-border/70 py-20">
      <div className="container-page space-y-12">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-electric">
            Cross-Platform Defense
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Web, Installable PWA, and Native Android
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Use one ScamShield AI account across desktop, mobile browser PWA, and the native Android Kotlin application—powered by the same central ML and risk engine.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="panel space-y-2.5 p-5">
              <div className="grid size-9 place-items-center rounded-xl bg-electric/10 text-electric">
                <Icon className="size-4" />
              </div>
              <h3 className="font-display text-sm font-semibold">{title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="panel flex flex-col justify-between space-y-4 p-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-electric">
                <Smartphone className="size-4" /> Native Android Application (Kotlin + Compose)
              </div>
              <h3 className="font-display text-xl font-semibold">
                ScamShield AI Android v{androidInfo?.version_name || "1.0.0"}
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Minimum Android 8.0 (SDK {androidInfo?.min_android_sdk || 26}). Includes Splash, Permission Onboarding Wizard, Phone OTP & Email Auth, CallScreeningService, NotificationListenerService, SMS Receiver, and WorkManager background sync.
              </p>
              <div className="rounded-lg border border-border/70 bg-muted/20 p-3 text-[11px] text-muted-foreground">
                {androidInfo?.apk_built && androidInfo.apk_url ? (
                  <div className="space-y-1">
                    <p>Status: <strong className="text-emerald-400">Verified APK Ready</strong></p>
                    {androidInfo.apk_sha256 && <p className="break-all font-mono">SHA-256: {androidInfo.apk_sha256}</p>}
                    {androidInfo.apk_size_bytes && <p>Size: {(androidInfo.apk_size_bytes / (1024 * 1024)).toFixed(2)} MB</p>}
                  </div>
                ) : (
                  <p>
                    APK status: <strong className="text-amber-400">Source ready in android/</strong> — build locally with{" "}
                    <code className="rounded bg-muted px-1 py-0.5">gradlew.bat assembleDebug</code> (requires JDK 17 & Android SDK; see{" "}
                    <code className="rounded bg-muted px-1 py-0.5">docs/APK_BUILD.md</code>).
                  </p>
                )}
              </div>
            </div>
            <div>
              {androidInfo?.apk_built && androidInfo.apk_url ? (
                <Button asChild>
                  <a href={androidInfo.apk_url} download>
                    <Download /> Download Android APK
                  </a>
                </Button>
              ) : (
                <Button variant="outline" disabled>
                  <Download /> APK Not Built on This Host
                </Button>
              )}
            </div>
          </div>

          <div className="panel flex flex-col justify-between space-y-4 p-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <ShieldCheck className="size-4" /> Progressive Web App (PWA)
              </div>
              <h3 className="font-display text-xl font-semibold">Install ScamShield AI on Any Device</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Installable on Android Chrome, Edge, and desktop browsers with offline fallback, safe static caching (never caching auth tokens or private scans), and automatic update detection.
              </p>
            </div>
            <div>
              <Button onClick={() => void promptInstall()} disabled={isInstalled}>
                <Download /> {isInstalled ? "PWA Already Installed" : "Install PWA App"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
