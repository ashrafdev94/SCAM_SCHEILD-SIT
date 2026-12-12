import type { Indicator } from "@/types";
import { cn } from "@/lib/utils";

const priority: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 };
const classFor: Record<string, string> = {
  low: "highlight highlight-low",
  medium: "highlight highlight-medium",
  high: "highlight",
  critical: "highlight",
};

export function EvidenceText({
  text,
  indicators,
  className,
}: {
  text: string;
  indicators: Indicator[];
  className?: string;
}) {
  const severities = new Array<string | null>(text.length).fill(null);
  for (const indicator of indicators) {
    if (indicator.start_index == null || indicator.end_index == null) continue;
    const start = Math.max(0, Math.min(text.length, indicator.start_index));
    const end = Math.max(start, Math.min(text.length, indicator.end_index));
    for (let i = start; i < end; i += 1) {
      const existing = severities[i];
      if (!existing || (priority[indicator.severity] || 0) > (priority[existing] || 0)) {
        severities[i] = indicator.severity;
      }
    }
  }

  const nodes: React.ReactNode[] = [];
  let index = 0;
  while (index < text.length) {
    const severity = severities[index];
    let end = index + 1;
    while (end < text.length && severities[end] === severity) end += 1;
    const chunk = text.slice(index, end);
    if (severity) {
      nodes.push(
        <mark key={`${index}-${severity}`} className={classFor[severity] || "highlight"} title={`${severity} risk indicator`}>
          {chunk}
        </mark>,
      );
    } else {
      nodes.push(<span key={index}>{chunk}</span>);
    }
    index = end;
  }

  return (
    <p className={cn("whitespace-pre-wrap break-words text-sm leading-7", className)}>
      {nodes.length ? nodes : text}
    </p>
  );
}
