"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, FileAudio, Loader2, Mic, ShieldCheck, Trash2, UploadCloud, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { demoAudio } from "@/lib/demo";
import { cn } from "@/lib/utils";
import type { Analysis } from "@/types";

const ACCEPTED = ".wav,.mp3,.m4a,.aac,.ogg,.flac,.webm,.mp4";
const MAX_MB = 25;

type Stage = "idle" | "uploading" | "analyzing";

export default function VoiceScannerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [audioAvailable, setAudioAvailable] = useState<boolean | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/v1/health")
      .then((response) => response.json())
      .then((data) => setAudioAvailable(Boolean(data?.audio?.available)))
      .catch(() => setAudioAvailable(false));
  }, []);

  const acceptFile = (candidate: File) => {
    const extension = candidate.name.toLowerCase().split(".").pop() || "";
    if (!["wav", "mp3", "m4a"].includes(extension)) {
      setError("Unsupported format. Upload a WAV, MP3 or M4A file.");
      return;
    }
    if (candidate.size > MAX_MB * 1024 * 1024) {
      setError(`File is too large. Maximum size is ${MAX_MB} MB.`);
      return;
    }
    if (candidate.size === 0) {
      setError("The file is empty.");
      return;
    }
    setError(null);
    setResult(null);
    setFile(candidate);
    setDuration(null);
    const url = URL.createObjectURL(candidate);
    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = url;
    audio.onloadedmetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? Math.round(audio.duration) : null);
      URL.revokeObjectURL(url);
    };
    audio.onerror = () => URL.revokeObjectURL(url);
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      setIsDemo(false);
      acceptFile(dropped);
    }
  };

  const loadDemo = async () => {
    try {
      const response = await fetch(demoAudio.src);
      if (!response.ok) throw new Error("missing");
      const blob = await response.blob();
      const demoFile = new File([blob], "scam-call-demo.wav", { type: "audio/wav" });
      setIsDemo(true);
      setConsent(true);
      acceptFile(demoFile);
      toast.success("Demo call loaded. Confirm consent and analyse.");
    } catch {
      toast.error("The demo recording is not available in this build.");
    }
  };

  const analyze = async () => {
    if (!file) return;
    if (!consent) {
      setError("Confirm that you have consent to process this recording.");
      return;
    }
    setStage("uploading");
    setError(null);
    try {
      const analysis = await api.analyze.audio(file, consent, isDemo);
      setResult(analysis);
      setStage("idle");
      toast.success("Transcription and analysis complete");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Audio analysis failed.";
      setError(message);
      setStage("idle");
      toast.error(message);
    }
  };

  if (result) {
    return (
      <div>
        <PageHeader
          eyebrow="Voice scanner"
          title="Call analysis result"
          description="The transcript is saved with the analysis. The uploaded audio file was deleted after transcription."
        />
        <AnalysisResult analysis={result} onReset={() => { setResult(null); setFile(null); setConsent(false); setIsDemo(false); }} />
      </div>
    );
  }

  const busy = stage !== "idle";

  return (
    <div>
      <PageHeader
        eyebrow="Voice scanner"
        title="Analyse a suspicious call recording"
        description="Faster-Whisper transcribes the audio on the server CPU, then the text engine checks the transcript for fraud patterns."
        actions={
          audioAvailable === null ? null : (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]",
                audioAvailable
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-400",
              )}
            >
              <span className={cn("size-1.5 rounded-full", audioAvailable ? "bg-emerald-500" : "bg-amber-500")} />
              {audioAvailable ? "Transcription service ready" : "Transcription unavailable on this server"}
            </span>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-4">
          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "rounded-2xl border-2 border-dashed bg-card p-8 text-center transition-colors",
              dragging ? "border-electric bg-electric/5" : "border-border",
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={(event) => {
                const selected = event.target.files?.[0];
                if (selected) {
                  setIsDemo(false);
                  acceptFile(selected);
                }
              }}
            />
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-violet/10 text-violet">
              <UploadCloud className="size-6" />
            </div>
            <h2 className="mt-4 font-display text-base font-semibold">Drop a recording here</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              WAV, MP3 or M4A · up to {MAX_MB} MB · up to 5 minutes
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
                <FileAudio /> Choose file
              </Button>
              <Button size="sm" variant="outline" onClick={loadDemo} disabled={busy}>
                <Wand2 /> Load demo call
              </Button>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">The demo call is synthetic and clearly labelled in the result.</p>
          </div>

          {file && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-xl bg-violet/10 text-violet">
                  <AudioLines className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(2)} MB{duration ? ` · ${duration}s` : ""}
                    {isDemo ? " · demo recording" : ""}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remove file"
                  onClick={() => { setFile(null); setDuration(null); setIsDemo(false); setError(null); }}
                  disabled={busy}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>

              <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-border bg-background/40 p-3 text-[12px] leading-relaxed text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 size-4 shrink-0 rounded border-input accent-blue-600"
                  disabled={busy}
                />
                <span>
                  I confirm that I have permission to process this recording and consent to
                  transcription on this server. I understand the audio file is deleted after
                  processing and only the transcript is saved.
                </span>
              </label>

              {error && (
                <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                  {error}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button onClick={analyze} disabled={busy || !consent}>
                  {busy ? <Loader2 className="animate-spin" /> : <Mic />}
                  {stage === "uploading" ? "Uploading & transcribing…" : stage === "analyzing" ? "Analysing transcript…" : "Transcribe & analyse"}
                </Button>
                <span className="text-[11px] text-muted-foreground">CPU inference can take a minute for longer calls.</span>
              </div>
              {busy && (
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-1/2 animate-shimmer rounded-full bg-gradient-to-r from-electric to-violet bg-[length:400px_100%]" />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck className="size-4 text-safe" /> Privacy and limits
            </div>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-muted-foreground">
              <li>• Audio is written to a temporary folder and deleted after transcription.</li>
              <li>• Only the transcript is stored, so you can review the evidence later.</li>
              <li>• Speech-to-text errors can hide or add words. Check the transcript against the audio.</li>
              <li>• ScamShield does not verify the speaker&apos;s identity or emotion.</li>
              <li>• Code-mixed speech may reduce transcription accuracy.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">Demo script</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              {demoAudio.description}
            </p>
            <p className="mt-3 rounded-lg border border-border bg-background/50 p-3 text-[12px] italic">
              &ldquo;Hello sir, I am calling from your bank. Your account is blocked for KYC verification. Press one, or read me the OTP you received.&rdquo;
            </p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              If the demo file is not present, upload your own synthetic test clip. Do not upload a
              real call without consent.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
