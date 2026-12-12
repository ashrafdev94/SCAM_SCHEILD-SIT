"use client";

import { Check, Palette } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/dashboard/page-header";
import { CYBER_THEMES, useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

export default function ThemeStudioPage() {
  const { cyberTheme, setCyberTheme, activePreset } = useTheme();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cyber Theme Studio"
        description="Customize the ScamShield AI interface across 10 enterprise security themes. Preferences are persisted locally."
      />

      <div className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <div
            className="grid size-10 place-items-center rounded-xl border border-border"
            style={{ backgroundColor: activePreset.primaryHex }}
          >
            <Palette className="size-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold">Active Theme: {activePreset.name}</p>
            <p className="text-xs text-muted-foreground">{activePreset.description}</p>
          </div>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs uppercase tracking-wider text-muted-foreground">
          {activePreset.mode} mode
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CYBER_THEMES.map((preset) => {
          const active = cyberTheme === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setCyberTheme(preset.id);
                toast.success(`Theme switched to ${preset.name}`);
              }}
              className={cn(
                "panel flex flex-col justify-between p-4 text-left transition-all hover:border-electric/60",
                active && "border-electric ring-2 ring-electric/30",
              )}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="size-4 rounded-full" style={{ backgroundColor: preset.primaryHex }} />
                    <span className="size-4 rounded-full" style={{ backgroundColor: preset.secondaryHex }} />
                  </div>
                  {active && <Check className="size-4 text-electric" />}
                </div>
                <h3 className="mt-3 font-display text-sm font-semibold">{preset.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{preset.description}</p>
              </div>
              <span className="mt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
                {preset.mode}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
