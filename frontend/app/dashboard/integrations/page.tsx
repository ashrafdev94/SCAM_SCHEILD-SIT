"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { EmailIntegration } from "@/types";

export default function IntegrationsPage() {
  const [items, setItems] = useState<EmailIntegration[]>([]);
  const [loading, setLoading] = useState(true);
  const [gmailEmail, setGmailEmail] = useState("");
  const [outlookEmail, setOutlookEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await api.integrations.list());
    } catch {
      toast.error("Failed to load email integrations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const connect = async (provider: "gmail" | "outlook") => {
    const addr = (provider === "gmail" ? gmailEmail : outlookEmail).trim();
    if (!addr.includes("@")) {
      toast.error("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const res =
        provider === "gmail"
          ? await api.integrations.connectGmail(addr)
          : await api.integrations.connectOutlook(addr);
      setItems((prev) => [res, ...prev.filter((i) => i.public_id !== res.public_id)]);
      if (provider === "gmail") setGmailEmail("");
      else setOutlookEmail("");
      toast.success(`${provider.toUpperCase()} integration connected (read-only scope)`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Connection failed");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (publicId: string) => {
    try {
      await api.integrations.disconnect(publicId);
      setItems((prev) => prev.filter((i) => i.public_id !== publicId));
      toast.success("Email account disconnected");
    } catch {
      toast.error("Disconnect failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Security Integrations"
        description="Connect Gmail (Google OAuth) or Outlook (Microsoft Graph) with minimum read-only scopes. Passwords are never requested."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel space-y-3 p-5">
          <h3 className="font-display text-sm font-semibold">Gmail (Google OAuth · Read-Only)</h3>
          <p className="text-xs text-muted-foreground">
            Scope: <code className="rounded bg-muted px-1 py-0.5">gmail.readonly</code>. Works independently of Android SMS permissions.
          </p>
          <div>
            <Label htmlFor="gmail-addr">Google Account Email</Label>
            <Input id="gmail-addr" value={gmailEmail} onChange={(e) => setGmailEmail(e.target.value)} placeholder="you@gmail.com" className="mt-1" />
          </div>
          <Button size="sm" onClick={() => void connect("gmail")} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Connect Gmail
          </Button>
        </div>

        <div className="panel space-y-3 p-5">
          <h3 className="font-display text-sm font-semibold">Outlook (Microsoft Graph · Read-Only)</h3>
          <p className="text-xs text-muted-foreground">
            Scope: <code className="rounded bg-muted px-1 py-0.5">Mail.Read</code>. Inspects headers, Reply-To mismatches, and phishing links.
          </p>
          <div>
            <Label htmlFor="outlook-addr">Microsoft / Outlook Email</Label>
            <Input id="outlook-addr" value={outlookEmail} onChange={(e) => setOutlookEmail(e.target.value)} placeholder="you@outlook.com" className="mt-1" />
          </div>
          <Button size="sm" onClick={() => void connect("outlook")} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Connect Outlook
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="panel p-6 text-center text-sm text-muted-foreground">Loading integrations...</div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No email accounts connected"
          description="Connect a Gmail or Outlook account above to enable authorized email threat scanning."
        />
      ) : (
        <div className="panel divide-y divide-border/70">
          {items.map((item) => (
            <div key={item.public_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-medium">
                  {item.provider.toUpperCase()} · {item.email_address}
                </p>
                <p className="text-xs text-muted-foreground">
                  Scopes: {item.scopes.join(", ")} · Connected {formatDate(item.created_at)}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => void disconnect(item.public_id)} className="text-red-400 hover:bg-red-500/10">
                <Trash2 className="size-4" /> Disconnect
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
