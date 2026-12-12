"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Search, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/providers/auth-provider";
import { api, ApiError } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";
import type { AdminUser, Paginated } from "@/types";

export default function AdminUsersPage() {
  const { user: admin } = useAuth();
  const [data, setData] = useState<Paginated<AdminUser> | null>(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.admin.users({
        q: query.trim() || undefined,
        role: role === "all" ? undefined : role,
        is_active: status === "active" ? true : status === "disabled" ? false : undefined,
        page,
        page_size: 15,
      });
      setData(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, [query, role, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = async (target: AdminUser, body: { is_active?: boolean; role?: string; is_verified?: boolean }, success: string) => {
    setBusy(target.id);
    try {
      await api.admin.updateUser(target.id, body);
      toast.success(success);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Update failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="User management"
        title="Accounts and access"
        description="Disable abusive accounts, verify users or grant administrator access. Every action is audited."
      />

      <div className="mb-4 grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1.5fr_0.7fr_0.7fr]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            placeholder="Search name or email…"
            className="h-10 pl-9"
          />
        </div>
        <Select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} aria-label="Filter by role">
          <option value="all">All roles</option>
          <option value="USER">Users</option>
          <option value="ADMIN">Admins</option>
        </Select>
        <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </Select>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-400">{error}</div>
      ) : loading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-16" />)}</div>
      ) : !data?.items.length ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No users match these filters.</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="hidden border-b border-border bg-muted/30 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground lg:grid lg:grid-cols-[1.6fr_0.5fr_0.55fr_0.6fr_1.1fr]">
            <span>User</span><span>Role</span><span>Status</span><span>Analyses</span><span className="text-right">Actions</span>
          </div>
          <div className="divide-y divide-border/60">
            {data.items.map((item) => {
              const isSelf = admin?.id === item.id;
              return (
                <div key={item.id} className="grid gap-2 px-4 py-3 lg:grid-cols-[1.6fr_0.5fr_0.55fr_0.6fr_1.1fr] lg:items-center">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-[13px] font-medium">
                      {item.full_name}
                      {isSelf && <span className="rounded bg-electric/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-electric">you</span>}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">{item.email} · joined {formatDate(item.created_at, false)}</p>
                  </div>
                  <div>
                    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider", item.role === "ADMIN" ? "border-violet/40 bg-violet/10 text-violet" : "border-border bg-muted/50 text-muted-foreground")}>
                      {item.role}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className={cn("size-1.5 rounded-full", item.is_active ? "bg-emerald-500" : "bg-red-500")} />
                    {item.is_active ? "Active" : "Disabled"}
                    {!item.is_verified && <span className="text-muted-foreground">· unverified</span>}
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">{item.analysis_count}</span>
                  <div className="flex flex-wrap justify-start gap-1.5 lg:justify-end">
                    {busy === item.id && <Loader2 className="mt-1.5 size-4 animate-spin text-muted-foreground" />}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === item.id || isSelf}
                      onClick={() =>
                        update(
                          item,
                          { is_active: !item.is_active },
                          item.is_active ? "Account disabled" : "Account reactivated",
                        )
                      }
                    >
                      {item.is_active ? <UserX /> : <UserCheck />}
                      {item.is_active ? "Disable" : "Enable"}
                    </Button>
                    {!item.is_verified && (
                      <Button size="sm" variant="ghost" disabled={busy === item.id} onClick={() => update(item, { is_verified: true }, "Account verified")}>
                        <ShieldCheck /> Verify
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy === item.id || isSelf}
                      onClick={() => {
                        const next = item.role === "ADMIN" ? "USER" : "ADMIN";
                        if (!window.confirm(`Change ${item.email} to ${next}?`)) return;
                        void update(item, { role: next }, `Role changed to ${next}`);
                      }}
                    >
                      {item.role === "ADMIN" ? "Make user" : "Make admin"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>{data.total} users total</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={data.page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                <ChevronLeft /> Previous
              </Button>
              <span className="tabular-nums">{data.page} / {data.pages}</span>
              <Button variant="outline" size="sm" disabled={data.page >= data.pages} onClick={() => setPage((value) => value + 1)}>
                Next <ChevronRight />
              </Button>
            </div>
          </div>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        You cannot disable or demote your own administrator account. Role checks are enforced on the
        server for every admin endpoint, not only in this interface.
      </p>
    </div>
  );
}
