import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | null | undefined, withTime = true): string {
  if (!value) return "—";
  const normalized = value.endsWith("Z") || value.includes("+") ? value : `${value}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function timeAgo(value: string): string {
  const normalized = value.endsWith("Z") || value.includes("+") ? value : `${value}Z`;
  const diff = Date.now() - new Date(normalized).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value, false);
}

export function riskTheme(level: string) {
  switch (level) {
    case "CRITICAL":
      return {
        text: "text-red-400",
        bg: "bg-red-500/12",
        border: "border-red-500/35",
        dot: "bg-red-500",
        label: "Critical",
      };
    case "HIGH":
      return {
        text: "text-orange-400",
        bg: "bg-orange-500/12",
        border: "border-orange-500/35",
        dot: "bg-orange-500",
        label: "High",
      };
    case "MEDIUM":
      return {
        text: "text-amber-400",
        bg: "bg-amber-500/12",
        border: "border-amber-500/35",
        dot: "bg-amber-500",
        label: "Medium",
      };
    default:
      return {
        text: "text-emerald-400",
        bg: "bg-emerald-500/12",
        border: "border-emerald-500/35",
        dot: "bg-emerald-500",
        label: "Low",
      };
  }
}

export function classificationLabel(value: string): string {
  return (
    {
      scam: "Scam indicators found",
      suspicious: "Suspicious",
      likely_legit: "Likely legitimate",
      likely_safe: "Likely safe",
    }[value] || value
  );
}

export function typeLabel(value: string): string {
  return (
    {
      text: "Message",
      audio: "Voice",
      url: "URL",
      email: "Email",
      document: "Document",
      qr: "QR Code",
    }[value] || value
  );
}

export function categoryLabel(value: string | null | undefined): string {
  if (!value) return "Not determined";
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function truncate(text: string, length = 80): string {
  return text.length > length ? `${text.slice(0, length)}…` : text;
}
