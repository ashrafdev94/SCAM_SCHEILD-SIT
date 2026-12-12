"use client";

import { useState } from "react";
import { Loader2, MailWarning, Upload } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { Analysis } from "@/types";

export default function EmailScannerPage() {
  const [sender, setSender] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [rawHeaders, setRawHeaders] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() && !body.trim()) {
      toast.error("Enter an email subject or body.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.analyze.email({
        sender: sender || undefined,
        display_name: displayName || undefined,
        reply_to: replyTo || undefined,
        subject,
        body,
        raw_headers: rawHeaders || undefined,
      });
      setResult(res);
      toast.success("Email security scan complete");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Email analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const handleEmlUpload = async (file: File) => {
    setLoading(true);
    try {
      const res = await api.analyze.emailFile(file);
      setResult(res);
      toast.success(`Analyzed ${file.name}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not parse .eml file");
    } finally {
      setLoading(false);
    }
  };

  const loadSamplePhish = () => {
    setDisplayName("HDFC Bank Security");
    setSender("alerts-security@gmail.com");
    setReplyTo("verify-desk@hdfc-kyc-update.top");
    setSubject("URGENT: Your NetBanking account will be suspended today");
    setBody("Dear Customer, your KYC is expired. Click http://hdfc-kyc-verify.top/login and enter your password and OTP immediately.");
    setRawHeaders("Authentication-Results: spf=fail dkim=fail dmarc=fail");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Security Scanner"
        description="Inspect sender spoofing, Reply-To mismatches, SPF/DKIM/DMARC header failures, embedded links, and phishing patterns. HTML scripts are stripped and never executed."
        actions={
          <Button variant="outline" size="sm" onClick={loadSamplePhish}>
            Load phishing sample
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[460px_1fr]">
        <form onSubmit={handleAnalyze} className="panel space-y-3.5 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="em-dn">Display Name</Label>
              <Input id="em-dn" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. HDFC Bank" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="em-sender">Sender Email</Label>
              <Input id="em-sender" value={sender} onChange={(e) => setSender(e.target.value)} placeholder="alerts@domain.com" className="mt-1" />
            </div>
          </div>

          <div>
            <Label htmlFor="em-reply">Reply-To Address (optional)</Label>
            <Input id="em-reply" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} placeholder="reply@otherdomain.com" className="mt-1" />
          </div>

          <div>
            <Label htmlFor="em-subject">Subject</Label>
            <Input id="em-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject line" className="mt-1" />
          </div>

          <div>
            <Label htmlFor="em-body">Email Body</Label>
            <Textarea id="em-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Paste email body..." className="mt-1" />
          </div>

          <div>
            <Label htmlFor="em-hdr">Authentication Headers (optional)</Label>
            <Textarea id="em-hdr" rows={2} value={rawHeaders} onChange={(e) => setRawHeaders(e.target.value)} placeholder="Authentication-Results: spf=pass dkim=pass..." className="mt-1 font-mono text-xs" />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" className="flex-1" disabled={loading}>
              {loading ? <Loader2 className="animate-spin" /> : <MailWarning />}
              Analyze Email
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium hover:bg-accent/50">
              <Upload className="size-3.5 text-electric" /> Upload .eml
              <input
                type="file"
                accept=".eml"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleEmlUpload(f);
                }}
              />
            </label>
          </div>
        </form>

        <div>
          {result ? (
            <AnalysisResult analysis={result} onReset={() => setResult(null)} />
          ) : (
            <div className="panel grid min-h-[320px] place-items-center p-8 text-center">
              <div className="max-w-sm space-y-2">
                <MailWarning className="mx-auto size-8 text-electric/80" />
                <h3 className="font-display text-base font-semibold">Email Threat Inspection</h3>
                <p className="text-xs text-muted-foreground">
                  Paste email fields or upload a raw `.eml` file to detect brand spoofing, Reply-To mismatches, authentication failures, and malicious links.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
