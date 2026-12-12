"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileSearch,
  FileText,
  Gauge,
  GraduationCap,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  MailWarning,
  Menu,
  MessageSquareWarning,
  Mic,
  Palette,
  QrCode,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Smartphone,
  UserCog,
  Users,
  X,
} from "lucide-react";

import { Brand } from "@/components/brand";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/types";

const userNav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/universal-scanner", label: "Universal Scanner", icon: Radar },
  { href: "/dashboard/text-scanner", label: "Text Scanner", icon: MessageSquareWarning },
  { href: "/dashboard/voice-scanner", label: "Voice Scanner", icon: Mic },
  { href: "/dashboard/url-scanner", label: "URL Scanner", icon: Link2 },
  { href: "/dashboard/email-scanner", label: "Email Security", icon: MailWarning },
  { href: "/dashboard/document-scanner", label: "Document Security", icon: FileSearch },
  { href: "/dashboard/qr-scanner", label: "QR Code Scanner", icon: QrCode },
  { href: "/dashboard/incidents", label: "Incidents", icon: Siren },
  { href: "/dashboard/mobile-events", label: "Mobile Sync", icon: Activity },
  { href: "/dashboard/devices", label: "Connected Devices", icon: Smartphone },
  { href: "/dashboard/integrations", label: "Email Integrations", icon: Mail },
  { href: "/dashboard/history", label: "Analysis History", icon: ClipboardList },
  { href: "/dashboard/reports", label: "Security Reports", icon: FileText },
  { href: "/dashboard/threat-intelligence", label: "Threat Intelligence", icon: ShieldAlert },
  { href: "/dashboard/education", label: "Security Education", icon: GraduationCap },
  { href: "/dashboard/theme-studio", label: "Theme Studio", icon: Palette },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const adminNav = [
  { href: "/admin", label: "Overview", icon: Gauge, exact: true },
  { href: "/admin/users", label: "User Management", icon: Users },
  { href: "/admin/rules", label: "Detection Rules", icon: SlidersHorizontal },
  { href: "/admin/system", label: "System Health", icon: ShieldCheck },
  { href: "/admin/audit", label: "Audit Logs", icon: BookOpen },
];

function NavList({ mode, onNavigate }: { mode: "user" | "admin"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = mode === "admin" ? adminNav : userNav;
  return (
    <nav className="flex flex-col gap-1" aria-label="Dashboard">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-colors",
              active
                ? "bg-electric/12 font-medium text-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <item.icon className={cn("size-[17px]", active ? "text-electric" : "text-muted-foreground group-hover:text-foreground")} />
            {item.label}
            {active && <span className="ml-auto size-1.5 rounded-full bg-electric" />}
          </Link>
        );
      })}
    </nav>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);
  if (!user) return null;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-xl border border-border/70 py-1.5 pl-1.5 pr-2.5 text-sm hover:bg-accent/50"
      >
        <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-electric to-violet text-[11px] font-bold text-white">
          {user.full_name.slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden max-w-[120px] truncate sm:block">{user.full_name}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-card"
        >
          <div className="border-b border-border px-3 py-2.5">
            <p className="truncate text-sm font-medium">{user.full_name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <span className="mt-1.5 inline-flex rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              {user.role}
            </span>
          </div>
          <Link href="/dashboard/settings" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent/60">
            <Settings className="size-4" /> Settings
          </Link>
          {user.role === "ADMIN" && (
            <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent/60">
              <UserCog className="size-4" /> Admin console
            </Link>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-400 hover:bg-red-500/10"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await api.notifications.list();
      setItems(res.items);
      setUnread(res.unread_count);
    } catch {
      // Ignore transient errors in header polling
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    try {
      await api.notifications.markRead(id);
      setItems((prev) => prev.map((n) => (n.public_id === id ? { ...n, is_read: true } : n)));
      setUnread((prev) => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  };

  const markAll = async () => {
    try {
      await api.notifications.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnread(0);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative"
      >
        <Bell className="size-[18px]" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-red-500 text-[9px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-border bg-card p-3.5 shadow-card">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Siren className="size-4 text-electric" /> Notifications
            </div>
            {unread > 0 && (
              <button type="button" onClick={() => void markAll()} className="text-[11px] text-electric hover:underline">
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              No alerts yet. High-risk scan detections and incident updates appear here automatically.
            </p>
          ) : (
            <div className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
              {items.slice(0, 8).map((n) => (
                <div
                  key={n.public_id}
                  className={cn(
                    "rounded-lg border p-2.5 text-xs transition-colors",
                    n.is_read ? "border-border/50 bg-transparent opacity-75" : "border-electric/30 bg-electric/5",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-snug">{n.title}</p>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => void markRead(n.public_id)}
                        className="shrink-0 text-[10px] text-electric hover:underline"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{n.message}</p>
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={() => setOpen(false)}
                      className="mt-1.5 inline-block text-[11px] font-medium text-electric hover:underline"
                    >
                      Inspect →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DashboardShell({ mode, children }: { mode: "user" | "admin"; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (mode === "admin" && user.role !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [loading, user, router, pathname, mode]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (loading || !user || (mode === "admin" && user.role !== "ADMIN")) {
    return (
      <div className="grid min-h-screen grid-cols-[260px_1fr]">
        <div className="hidden border-r border-border p-5 lg:block">
          <Skeleton className="mb-8 h-9 w-40" />
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        </div>
        <div className="p-6">
          <Skeleton className="mb-6 h-10 w-64" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28" />
            ))}
          </div>
          <Skeleton className="mt-4 h-80 w-full" />
        </div>
      </div>
    );
  }

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim()) router.push(`/dashboard/history?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="min-h-screen bg-background">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-ink-950/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-border bg-card/95 backdrop-blur-xl transition-transform lg:z-30 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Brand href={mode === "admin" ? "/admin" : "/dashboard"} />
          <button
            type="button"
            className="grid size-8 place-items-center rounded-lg hover:bg-accent lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          {mode === "admin" && (
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Administration
            </p>
          )}
          <NavList mode={mode} onNavigate={() => setMobileOpen(false)} />
          {mode === "admin" && (
            <div className="mt-4 border-t border-border pt-3">
              <Link
                href="/dashboard"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              >
                <LayoutDashboard className="size-[17px]" /> User dashboard
              </Link>
            </div>
          )}
          {mode === "user" && user.role === "ADMIN" && (
            <div className="mt-4 border-t border-border pt-3">
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              >
                <UserCog className="size-[17px]" /> Admin console
              </Link>
            </div>
          )}
        </div>
        <div className="border-t border-border p-3">
          <div className="rounded-xl border border-electric/20 bg-electric/5 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-electric">
              <ShieldCheck className="size-4" /> Stay safe
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              ScamShield will never ask for your OTP, PIN or password.
            </p>
            <a href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer" className="mt-2 inline-block text-[11px] text-electric hover:underline">
              Report fraud · 1930
            </a>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="grid size-9 place-items-center rounded-lg border border-border/60 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-4" />
          </button>
          <form onSubmit={submitSearch} className="relative hidden w-full max-w-sm sm:block">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your analyses…"
              aria-label="Search analyses"
              className="h-9 w-full rounded-xl border border-border bg-card/60 pl-9 pr-3 text-sm placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
          </form>
          <div className="ml-auto flex items-center gap-1.5">
            <Link
              href={mode === "admin" ? "/admin/system" : "/dashboard/text-scanner"}
              className="hidden items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-xs text-muted-foreground hover:bg-accent/50 md:flex"
            >
              <ShieldCheck className="size-3.5 text-safe" />
              {mode === "admin" ? "System status" : "New scan"}
            </Link>
            <Notifications />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
