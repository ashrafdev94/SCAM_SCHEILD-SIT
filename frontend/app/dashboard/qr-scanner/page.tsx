"use client";

import { useState } from "react";
import { Loader2, QrCode, Upload } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import type { Analysis } from "@/types";

export default function QrScannerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Analysis | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Select a QR code image first.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.analyze.qr(file);
      setResult(res);
      toast.success("QR code decoded and analyzed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "QR scan failed");
    } finally {
      setLoading(false);
    }
  };

  const upiDetails = (result?.meta?.upi_details || {}) as Record<string, string>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="QR Code Security Scanner"
        description="Decode QR code images locally and inspect destination URLs, UPI payment requests, or scam text payloads without opening links."
      />

      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <form onSubmit={handleSubmit} className="panel space-y-4 p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center hover:bg-accent/30">
            <Upload className="size-8 text-electric" />
            <p className="mt-2 text-sm font-medium">{file ? file.name : "Upload QR Image (PNG, JPG, WebP)"}</p>
            <p className="mt-1 text-xs text-muted-foreground">Maximum image size: 5 MB</p>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.bmp"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          <Button type="submit" className="w-full" disabled={loading || !file}>
            {loading ? <Loader2 className="animate-spin" /> : <QrCode />}
            {loading ? "Decoding QR..." : "Decode & Scan QR"}
          </Button>
        </form>

        <div className="space-y-4">
          {result ? (
            <>
              {Object.keys(upiDetails).length > 0 && (
                <div className="panel p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    UPI Payment Payload Detected
                  </p>
                  <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                    {upiDetails.pa && <div>Payee VPA: <span className="font-mono">{upiDetails.pa}</span></div>}
                    {upiDetails.pn && <div>Payee Name: <strong>{upiDetails.pn}</strong></div>}
                    {upiDetails.am && <div>Amount: <strong>{upiDetails.am} {upiDetails.cu || "INR"}</strong></div>}
                    {upiDetails.tn && <div>Note: {upiDetails.tn}</div>}
                  </div>
                </div>
              )}
              <AnalysisResult analysis={result} onReset={() => setResult(null)} />
            </>
          ) : (
            <div className="panel grid min-h-[280px] place-items-center p-8 text-center">
              <div className="max-w-sm space-y-2">
                <QrCode className="mx-auto size-8 text-electric/80" />
                <h3 className="font-display text-base font-semibold">Local QR Inspection</h3>
                <p className="text-xs text-muted-foreground">
                  Decodes QR payloads offline with OpenCV and routes URLs, UPI payment URIs, or text through ScamShield&apos;s risk engine.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
