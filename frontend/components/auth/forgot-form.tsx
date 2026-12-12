"use client";

import { Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [devPath, setDevPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    setDevPath(null);
    try {
      const result = await api.auth.forgotPassword(email.trim());
      setMessage(result.message);
      if (result.reset_path) setDevPath(result.reset_path);
      toast.success("Reset request received");
    } catch (err) {
      const text = err instanceof ApiError ? err.message : "Request failed. Try again.";
      setError(text);
      toast.error(text);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </div>
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
          {message}
        </div>
      )}
      {devPath && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-xs text-amber-300">
          <p className="font-medium">Development mode: no email provider is configured.</p>
          <p className="mt-1 text-amber-200/80">Use this one-time reset link. It expires in 30 minutes.</p>
          <Link href={devPath} className="mt-2 inline-block break-all underline">
            {devPath}
          </Link>
        </div>
      )}
      <Button type="submit" className="w-full" size="lg" disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <Mail />}
        {loading ? "Sending…" : "Send reset instructions"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="text-electric hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
