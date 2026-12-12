"use client";

import { useState } from "react";
import { Loader2, Radar, Upload } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { Analysis } from "@/types";

export default function UniversalScannerPage() {
  const [content, setContent] = useState("");
  const [inputType, setInputType] = useState("auto");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);

  const handleScanText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !file) {
      toast.error("Paste content or choose a file to scan.");
      return;
    }
    setLoading(true);
    try {
      if (file) {
        const name = file.name.toLowerCase();
        let res: Analysis;
        if (name.endsWith(".eml")) {
          res = await api.analyze.emailFile(file);
        } else if (name.endsWith(".pdf") || name.endsWith(".docx") || name.endsWith(".txt")) {
          res = await api.analyze.document(file);
        } else if (/\.(png|jpe?g|webp|bmp)$/.test(name)) {
          res = await api.analyze.qr(file);
        } else if (/\.(wav|mp3|m4a|aac|ogg|flac|webm|mp4)$/.test(name)) {
          res = await api.analyze.audio(file, true);
        } else {
          toast.error("Unsupported file format for universal upload.");
          setLoading(false);
          return;
        }
        setResult(res);
        toast.success("Universal file scan complete");
      } else {
        const res = await api.analyze.universal(content, inputType);
        setResult(res);
        toast.success("Universal scan complete");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Scan failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Universal One-Click Scanner"
        description="Paste any message, URL, or raw email — or upload a document, .eml email, QR code image, or audio recording. ScamShield routes it to the appropriate detection pipeline."
      />

      <div className="grid gap-6 xl:grid-cols-[440px_1fr]">
        <form onSubmit={handleScanText} className="panel space-y-4 p-5">
          <div>
            <Label htmlFor="univ-mode">Input type</Label>
            <Select id="univ-mode" value={inputType} onChange={(e) => setInputType(e.target.value)} className="mt-1.5">
              <option value="auto">Auto-detect (URL / Email / Message)</option>
              <option value="text">SMS / Chat Message</option>
              <option value="url">Website URL</option>
              <option value="email">Raw Email</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="univ-content">Paste text, URL, or email headers + body</Label>
            <Textarea
              id="univ-content"
              rows={7}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (e.target.value) setFile(null);
              }}
              placeholder="Paste an SMS, WhatsApp message, suspicious URL, or raw email..."
              className="mt-1.5"
            />
          </div>

          <div className="rounded-xl border border-dashed border-border p-3.5">
            <Label htmlFor="univ-file" className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <Upload className="size-4 text-electric" />
              <span>
                {file
                  ? `Selected: ${file.name}`
                  : "Or upload PDF, DOCX, TXT, .EML, QR image (PNG/JPG), or Audio"}
              </span>
            </Label>
            <input
              id="univ-file"
              type="file"
              accept=".pdf,.docx,.txt,.eml,.png,.jpg,.jpeg,.webp,.bmp,.wav,.mp3,.m4a,.aac,.ogg,.flac,.webm,.mp4"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                setFile(picked);
                if (picked) setContent("");
              }}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <Radar />}
            {loading ? "Analyzing..." : "Run Universal Scan"}
          </Button>
        </form>

        <div>
          {result ? (
            <AnalysisResult analysis={result} onReset={() => setResult(null)} />
          ) : (
            <div className="panel grid min-h-[320px] place-items-center p-8 text-center">
              <div className="max-w-sm space-y-2">
                <Radar className="mx-auto size-8 text-electric/80" />
                <h3 className="font-display text-base font-semibold">Ready for universal inspection</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Submitted content is routed to NLP, URL heuristics, Email header checks, Document static analysis, or QR decoding without executing untrusted scripts or fetching external URLs.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
