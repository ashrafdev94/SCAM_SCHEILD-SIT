"use client";

import { useState } from "react";
import { FileSearch, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import type { Analysis } from "@/types";

export default function DocumentScannerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Select a PDF, DOCX, or TXT file first.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.analyze.document(file);
      setResult(res);
      toast.success("Document scan complete");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Document scan failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Security Scanner"
        description="Statically inspect PDF, DOCX, and TXT files for phishing text, embedded suspicious URLs, PDF JavaScript triggers, and Office VBA macros without executing any code."
      />

      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <form onSubmit={handleSubmit} className="panel space-y-4 p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center hover:bg-accent/30">
            <Upload className="size-8 text-electric" />
            <p className="mt-2 text-sm font-medium">{file ? file.name : "Choose PDF, DOCX, or TXT"}</p>
            <p className="mt-1 text-xs text-muted-foreground">Maximum file size: 10 MB</p>
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          <Button type="submit" className="w-full" disabled={loading || !file}>
            {loading ? <Loader2 className="animate-spin" /> : <FileSearch />}
            {loading ? "Inspecting document..." : "Scan Document"}
          </Button>
        </form>

        <div>
          {result ? (
            <AnalysisResult analysis={result} onReset={() => setResult(null)} />
          ) : (
            <div className="panel grid min-h-[280px] place-items-center p-8 text-center">
              <div className="max-w-sm space-y-2">
                <FileSearch className="mx-auto size-8 text-electric/80" />
                <h3 className="font-display text-base font-semibold">Static Document Analysis</h3>
                <p className="text-xs text-muted-foreground">
                  Extracts text, document metadata, and embedded URLs safely. Macros and PDF JavaScript are flagged without execution.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
