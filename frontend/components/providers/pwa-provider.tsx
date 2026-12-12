"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PWAContextValue {
  canInstall: boolean;
  isInstalled: boolean;
  isOnline: boolean;
  updateAvailable: boolean;
  promptInstall: () => Promise<void>;
  applyUpdate: () => void;
  dismissUpdate: () => void;
}

const PWAContext = createContext<PWAContextValue | null>(null);

export function PWAProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      toast.success("ScamShield AI installed");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
          }
          reg.addEventListener("updatefound", () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                setWaitingWorker(newWorker);
                setUpdateDismissed(false);
              }
            });
          });
        })
        .catch(() => {
          // Service worker registration skipped if unsupported
        });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) {
      toast.info("Use your browser menu ('Add to Home Screen' / 'Install App') to install ScamShield AI.");
      return;
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      window.location.reload();
    });
  }, [waitingWorker]);

  const dismissUpdate = useCallback(() => {
    setUpdateDismissed(true);
  }, []);

  const updateAvailable = Boolean(waitingWorker) && !updateDismissed;

  return (
    <PWAContext.Provider
      value={{
        canInstall: Boolean(deferredPrompt),
        isInstalled,
        isOnline,
        updateAvailable,
        promptInstall,
        applyUpdate,
        dismissUpdate,
      }}
    >
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-card/95 px-3.5 py-2 text-xs text-amber-300 shadow-card backdrop-blur-md">
          <WifiOff className="size-4 shrink-0" />
          <span>Offline mode — AI scanning paused until connection resumes.</span>
        </div>
      )}

      {updateAvailable && (
        <div className="fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-electric/40 bg-card/95 p-3.5 text-xs shadow-card backdrop-blur-md">
          <Download className="size-4 shrink-0 text-electric" />
          <div className="flex-1">
            <p className="font-semibold text-foreground">New ScamShield AI update available.</p>
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" onClick={applyUpdate} className="h-7 px-2.5 text-[11px]">
                <RefreshCw className="size-3" /> Update Now
              </Button>
              <Button size="sm" variant="ghost" onClick={dismissUpdate} className="h-7 px-2 text-[11px]">
                Later
              </Button>
            </div>
          </div>
          <button type="button" onClick={dismissUpdate} aria-label="Dismiss update" className="text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {children}
    </PWAContext.Provider>
  );
}

export function usePWA() {
  const ctx = useContext(PWAContext);
  if (!ctx) throw new Error("usePWA must be used inside PWAProvider");
  return ctx;
}
