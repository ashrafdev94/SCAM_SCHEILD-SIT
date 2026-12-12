"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Download, Loader2, Play, Radio, Search, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, API_BASE } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { MobileEvent } from "@/types";

const SOURCE_TABS = [
  { id: "ALL", label: "All Threats" },
  { id: "SMS_RECEIVED", label: "SMS Security" },
  { id: "EMAIL_RECEIVED", label: "Email Security" },
  { id: "CALL_SCREENED", label: "Call Security" },
  { id: "NOTIFICATION_RECEIVED", label: "App Notifications" },
  { id: "CRITICAL", label: "Critical" },
  { id: "SUSPICIOUS", label: "Suspicious" },
  { id: "SAFE", label: "Safe" },
];

export default function MobileEventsPage() {
  const [events, setEvents] = useState<MobileEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [replaying, setReplaying] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);
  const [activeTab, setActiveTab] = useState("ALL");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (activeTab === "CRITICAL" && ev.risk_level !== "CRITICAL") return false;
      else if (activeTab === "SUSPICIOUS" && ev.risk_level !== "MEDIUM" && ev.risk_level !== "HIGH") return false;
      else if (activeTab === "SAFE" && ev.risk_level !== "LOW") return false;
      else if (
        !["ALL", "CRITICAL", "SUSPICIOUS", "SAFE"].includes(activeTab) &&
        ev.event_type !== activeTab
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${ev.content_preview} ${ev.sender || ""} ${ev.source_app || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, activeTab, search]);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scamshield-mobile-events.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEvents(await api.mobile.sync());
    } catch {
      toast.error("Could not load mobile events");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const es = new EventSource(`${API_BASE}/mobile/stream`, { withCredentials: true });
    es.onopen = () => setStreamConnected(true);
    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data);
        if (parsed?.type === "mobile_event") {
          void load();
        }
      } catch {
        // ignore keepalive
      }
    };
    es.onerror = () => setStreamConnected(false);
    return () => es.close();
  }, [load]);

  const runDemoReplay = async () => {
    setReplaying(true);
    try {
      const res = await api.demo.replay("full_suite");
      setEvents((prev) => [...res.events, ...prev]);
      toast.success(`Replayed ${res.events.length} synthetic demonstration events`);
    } catch {
      toast.error("Demo replay failed");
    } finally {
      setReplaying(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Mobile Threat Synchronization"
        description="Real-time stream of SMS, Call Screening, Notification, and QR events synced from your connected Android devices."
        actions={
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                streamConnected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-border text-muted-foreground"
              }`}
            >
              <Radio className="size-3" /> {streamConnected ? "SSE Live" : "Connecting"}
            </span>
            <Button size="sm" variant="outline" onClick={exportJson} disabled={filtered.length === 0}>
              <Download /> Export JSON
            </Button>
            <Button size="sm" variant="outline" onClick={runDemoReplay} disabled={replaying}>
              {replaying ? <Loader2 className="animate-spin" /> : <Play />}
              Replay Demo Suite
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {SOURCE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                activeTab === t.id
                  ? "border-electric bg-electric/15 font-medium text-electric"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sender or content..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="panel p-8 text-center text-sm text-muted-foreground">Syncing mobile events...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No matching communication events"
          description="Events analyzed on your Android app appear here in real time, or click 'Replay Demo Suite' to test synthetic scenarios."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((ev) => (
            <div key={ev.public_id} className="panel space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge level={ev.risk_level} />
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium uppercase">
                    {ev.event_type.replace(/_/g, " ")}
                  </span>
                  {ev.is_demo && (
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-400">
                      DEMONSTRATION DATA — NOT A LIVE MOBILE EVENT
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold tabular-nums">Score: {Math.round(ev.risk_score)}/100</span>
              </div>
              <p className="text-sm font-medium">{ev.content_preview}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>Source: {ev.source_app || "Mobile"}</span>
                {ev.sender && <span>Sender: {ev.sender}</span>}
                <span>{formatDate(ev.event_timestamp)}</span>
              </div>
              {ev.recommended_action && (
                <p className="flex items-center gap-1.5 text-xs text-electric">
                  <ShieldAlert className="size-3.5 shrink-0" /> {ev.recommended_action}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
