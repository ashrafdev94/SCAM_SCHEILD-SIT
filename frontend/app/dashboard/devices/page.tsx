"use client";

import { useCallback, useEffect, useState } from "react";
import { Laptop, Plus, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { DeviceInfo } from "@/types";

export default function DevicesPage() {
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.devices.list();
      setDevices(list);
    } catch {
      toast.error("Failed to load connected devices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const registerCurrentBrowser = async () => {
    setRegistering(true);
    try {
      const fp = window.localStorage.getItem("scamshield-device-fp") || crypto.randomUUID();
      window.localStorage.setItem("scamshield-device-fp", fp);
      const created = await api.devices.register({
        device_name: "Web / PWA Browser",
        device_model: navigator.platform || "Browser",
        os_version: navigator.userAgent.slice(0, 50),
        app_version: "1.1.0",
        platform: "pwa",
        device_fingerprint: fp,
        capabilities: { web_push: "Notification" in window, service_worker: "serviceWorker" in navigator },
      });
      setDevices((prev) => [created, ...prev.filter((d) => d.public_id !== created.public_id)]);
      toast.success("This browser/PWA device is registered");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not register device");
    } finally {
      setRegistering(false);
    }
  };

  const disconnect = async (publicId: string) => {
    try {
      await api.devices.disconnect(publicId);
      setDevices((prev) => prev.filter((d) => d.public_id !== publicId));
      toast.success("Device disconnected");
    } catch {
      toast.error("Failed to disconnect device");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Connected Devices & Permissions"
        description="Manage Android and PWA devices linked to your ScamShield account and review individual permission states."
        actions={
          <Button size="sm" onClick={registerCurrentBrowser} disabled={registering}>
            <Plus /> Register This PWA / Browser
          </Button>
        }
      />

      {loading ? (
        <div className="panel p-8 text-center text-sm text-muted-foreground">Loading devices...</div>
      ) : devices.length === 0 ? (
        <EmptyState
          icon={Smartphone}
          title="No devices registered yet"
          description="Sign in from the ScamShield Android app or register this PWA browser to manage device permissions and real-time sync."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {devices.map((d) => (
            <div key={d.public_id} className="panel space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-xl bg-electric/10 text-electric">
                    {d.platform === "android" ? <Smartphone className="size-5" /> : <Laptop className="size-5" />}
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold">{d.device_name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {d.device_model} · {d.platform.toUpperCase()} v{d.app_version}
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => void disconnect(d.public_id)} className="text-red-400 hover:bg-red-500/10">
                  <Trash2 className="size-4" /> Disconnect
                </Button>
              </div>

              <div className="text-[11px] text-muted-foreground">
                Last seen: {formatDate(d.last_seen_at)} · ID: <span className="font-mono">{d.public_id.slice(0, 8)}</span>
              </div>

              <div className="space-y-2 border-t border-border/70 pt-3">
                <p className="flex items-center gap-1.5 text-xs font-medium">
                  <ShieldCheck className="size-3.5 text-electric" /> Permission Transparency
                </p>
                {d.permissions.map((p) => (
                  <div key={p.permission_key} className="rounded-lg border border-border/60 bg-muted/20 p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium capitalize">{p.permission_key.replace(/_/g, " ")}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                          p.status === "granted"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : p.status === "denied"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-slate-500/15 text-slate-400"
                        }`}
                      >
                        {p.status.replace("_", " ")}
                      </span>
                    </div>
                    {p.purpose && <p className="mt-1 text-[11px] text-muted-foreground">{p.purpose}</p>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
