"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Siren } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Incident, IncidentStatus } from "@/types";

const STATUSES: IncidentStatus[] = [
  "NEW",
  "UNDER_INVESTIGATION",
  "CONFIRMED",
  "FALSE_POSITIVE",
  "RESOLVED",
  "ARCHIVED",
];

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("HIGH");
  const [noteText, setNoteText] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.incidents.list({ status: statusFilter });
      setIncidents(list);
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch {
      toast.error("Failed to load incidents");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, selected]);

  useEffect(() => {
    void load();
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      toast.error("Enter an incident title.");
      return;
    }
    setSaving(true);
    try {
      const created = await api.incidents.create({ title, description, severity });
      setIncidents((prev) => [created, ...prev]);
      setSelected(created);
      setTitle("");
      setDescription("");
      setShowCreate(false);
      toast.success("Incident created");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not create incident");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (inc: Incident, nextStatus: string) => {
    try {
      const updated = await api.incidents.update(inc.public_id, { status: nextStatus });
      setIncidents((prev) => prev.map((i) => (i.public_id === updated.public_id ? updated : i)));
      setSelected(updated);
      toast.success(`Status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Update failed");
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteText.trim()) return;
    try {
      const updated = await api.incidents.addNote(selected.public_id, noteText.trim());
      setIncidents((prev) => prev.map((i) => (i.public_id === updated.public_id ? updated : i)));
      setSelected(updated);
      setNoteText("");
      toast.success("Investigation note added");
    } catch {
      toast.error("Could not add note");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Incident Management"
        description="Track, investigate, and resolve detected threats or create manual security incidents."
        actions={
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
              <option value="all">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace("_", " ")}</option>
              ))}
            </Select>
            <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
              <Plus /> New Incident
            </Button>
          </div>
        }
      />

      {showCreate && (
        <form onSubmit={handleCreate} className="panel space-y-3 p-5">
          <h3 className="font-display text-sm font-semibold">Create Security Incident</h3>
          <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
            <div>
              <Label htmlFor="inc-title">Title</Label>
              <Input id="inc-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Suspected KYC phishing campaign" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="inc-sev">Severity</Label>
              <Select id="inc-sev" value={severity} onChange={(e) => setSeverity(e.target.value)} className="mt-1">
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="inc-desc">Description</Label>
            <Textarea id="inc-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details, affected channel, or observed evidence..." className="mt-1" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />} Create
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="panel p-8 text-center text-sm text-muted-foreground">Loading incidents...</div>
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={Siren}
          title="No incidents recorded"
          description="Create an incident from any scan result or click 'New Incident' above to track an investigation."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="space-y-2">
            {incidents.map((inc) => (
              <button
                key={inc.public_id}
                type="button"
                onClick={() => setSelected(inc)}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                  selected?.public_id === inc.public_id
                    ? "border-electric bg-electric/10"
                    : "border-border bg-card hover:bg-accent/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <RiskBadge level={inc.severity} />
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium">
                    {inc.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 line-clamp-1 text-sm font-medium">{inc.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(inc.updated_at)}</p>
              </button>
            ))}
          </div>

          {selected && (
            <div className="panel space-y-5 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <RiskBadge level={selected.severity} />
                    <span className="font-mono text-xs text-muted-foreground">#{selected.public_id.slice(0, 8)}</span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-semibold">{selected.title}</h2>
                  {selected.description && <p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>}
                </div>
                <Select value={selected.status} onChange={(e) => void handleStatusChange(selected, e.target.value)} className="w-48">
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace("_", " ")}</option>
                  ))}
                </Select>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Investigation Timeline</h3>
                <div className="mt-3 space-y-2.5">
                  {selected.notes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="uppercase">{n.note_type.replace("_", " ")}</span>
                        <span>{formatDate(n.created_at)}</span>
                      </div>
                      <p className="mt-1 text-foreground">{n.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddNote} className="flex gap-2">
                <Input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an investigation note..."
                />
                <Button type="submit" size="sm">Add Note</Button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
