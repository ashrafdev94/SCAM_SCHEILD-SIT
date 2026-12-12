"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Save, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Rule } from "@/types";

const severityTone: Record<string, string> = {
  critical: "text-red-400",
  high: "text-orange-400",
  medium: "text-amber-400",
  low: "text-emerald-400",
};

export default function AdminRulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.admin.rules();
      setRules(result.items);
      setWeights(Object.fromEntries(result.items.map((rule) => [rule.rule_id, rule.weight])));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load rules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = async (rule: Rule, body: { enabled?: boolean; weight?: number }) => {
    setBusy(rule.rule_id);
    try {
      const updated = await api.admin.updateRule(rule.rule_id, body);
      setRules((current) => current.map((item) => (item.rule_id === rule.rule_id ? updated : item)));
      setWeights((current) => ({ ...current, [rule.rule_id]: updated.weight }));
      toast.success(`${rule.rule_id} updated`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Rule update failed.");
      await load();
    } finally {
      setBusy(null);
    }
  };

  const grouped = rules.reduce<Record<string, Rule[]>>((acc, rule) => {
    (acc[rule.category] ||= []).push(rule);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        eyebrow="Detection rules"
        title="Rule configuration"
        description="Enable or disable rules and adjust their weight. Changes apply to the next analysis. Default patterns are defined in code and audited."
        actions={<Button variant="outline" size="sm" onClick={() => void load()}>Reload</Button>}
      />

      <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-[12px] leading-relaxed text-muted-foreground">
        <SlidersHorizontal className="mt-0.5 size-4 shrink-0 text-amber-400" />
        Weight changes affect the risk score immediately. Re-evaluate against validation data after
        changing weights or disabling rules.
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-400">{error}</div>
      ) : loading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-16" />)}</div>
      ) : (
        <div className="space-y-5">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="border-b border-border bg-muted/30 px-4 py-2.5">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{category.replace(/-/g, " ")}</h2>
              </div>
              <div className="divide-y divide-border/60">
                {items.map((rule) => (
                  <div key={rule.rule_id} className="grid gap-3 px-4 py-3.5 lg:grid-cols-[1fr_140px_110px_90px] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{rule.rule_id}</span>
                        <span className={cn("text-[10px] font-semibold uppercase tracking-wider", severityTone[rule.severity] || "text-muted-foreground")}>{rule.severity}</span>
                        {rule.overridden && <span className="rounded bg-electric/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-electric">modified</span>}
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{rule.explanation}</p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-muted-foreground">Weight</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={weights[rule.rule_id] ?? rule.weight}
                        onChange={(event) =>
                          setWeights((current) => ({ ...current, [rule.rule_id]: Number(event.target.value) }))
                        }
                        className="h-8 w-16 rounded-lg border border-input bg-background/60 px-2 text-center text-xs"
                        aria-label={`Weight for ${rule.rule_id}`}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Save weight"
                        disabled={busy === rule.rule_id || weights[rule.rule_id] === rule.weight}
                        onClick={() => void apply(rule, { weight: weights[rule.rule_id] })}
                      >
                        {busy === rule.rule_id ? <Loader2 className="animate-spin" /> : <Save />}
                      </Button>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={rule.enabled}
                        disabled={busy === rule.rule_id}
                        onCheckedChange={(checked) => void apply(rule, { enabled: checked })}
                        label={`Enable ${rule.rule_id}`}
                      />
                      <span className="text-[11px] text-muted-foreground">{rule.enabled ? "Enabled" : "Disabled"}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground lg:text-right">{rule.overridden ? "Customised" : "Default"}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
