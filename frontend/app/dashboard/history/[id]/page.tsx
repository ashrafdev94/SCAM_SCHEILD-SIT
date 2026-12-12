"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AnalysisResult } from "@/components/dashboard/analysis-result";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import type { Analysis } from "@/types";

export default function AnalysisDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    api.history
      .get(params.id)
      .then((data) => {
        if (active) setAnalysis(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Could not load this analysis.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  const remove = async () => {
    if (!analysis) return;
    if (!window.confirm("Delete this analysis permanently?")) return;
    setDeleting(true);
    try {
      await api.history.remove(analysis.public_id);
      toast.success("Analysis deleted");
      router.push("/dashboard/history");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Delete failed.");
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/history" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to history
        </Link>
        {analysis && (
          <Button variant="outline" size="sm" onClick={remove} disabled={deleting}>
            {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete analysis
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-56 w-full" />
          <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-8 text-center">
          <p className="text-sm text-red-400">{error}</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href="/dashboard/history">Return to history</Link>
          </Button>
        </div>
      ) : analysis ? (
        <AnalysisResult analysis={analysis} />
      ) : null}
    </div>
  );
}
