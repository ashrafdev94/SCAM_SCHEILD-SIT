"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, KeyRound, Loader2, LogOut, Moon, Sun, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!user) return null;

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    try {
      await api.auth.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      toast.success("Password changed. Sign in again.");
      router.push("/login");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Password change failed.";
      setPasswordError(message);
      toast.error(message);
    } finally {
      setPasswordBusy(false);
    }
  };

  const deleteAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setDeleteError(null);
    if (deletePhrase !== "DELETE") {
      setDeleteError("Type DELETE to confirm.");
      return;
    }
    if (!window.confirm("Delete your account and every saved analysis? This cannot be undone.")) return;
    setDeleteBusy(true);
    try {
      await api.auth.deleteAccount(deletePassword);
      toast.success("Account deleted");
      router.push("/");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Account deletion failed.";
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title="Account and preferences"
        description="Manage your profile, security, appearance and data."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><UserRound className="size-4 text-electric" /> Profile</div>
            <div className="mt-4 flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-electric to-violet text-lg font-semibold text-white">
                {user.full_name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="font-medium">{user.full_name}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <dl className="mt-4 grid gap-2 text-xs">
              <div className="flex justify-between border-b border-border/60 py-1.5">
                <dt className="text-muted-foreground">Role</dt><dd className="font-medium">{user.role}</dd>
              </div>
              <div className="flex justify-between border-b border-border/60 py-1.5">
                <dt className="text-muted-foreground">Member since</dt><dd className="font-medium">{formatDate(user.created_at, false)}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-muted-foreground">Email verified</dt>
                <dd className="font-medium">{user.is_verified ? "Yes" : "Not verified"}</dd>
              </div>
            </dl>
            <p className="mt-3 rounded-lg border border-border bg-background/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
              Account verification is recorded, but email delivery is not configured in this local
              deployment. An administrator can verify accounts.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><Sun className="size-4 text-amber-400" /> Appearance</div>
            <p className="mt-1.5 text-xs text-muted-foreground">Choose a theme. The default is midnight navy.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { value: "dark" as const, label: "Dark", icon: Moon },
                { value: "light" as const, label: "Light", icon: Sun },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTheme(option.value)}
                  className={`flex items-center justify-between rounded-xl border p-3 text-sm ${theme === option.value ? "border-electric/50 bg-electric/10" : "border-border hover:bg-accent/40"}`}
                >
                  <span className="flex items-center gap-2"><option.icon className="size-4" /> {option.label}</span>
                  {theme === option.value && <Check className="size-4 text-electric" />}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><LogOut className="size-4 text-muted-foreground" /> Session</div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Your session uses an HTTP-only cookie. Signing out revokes it on the server.
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void logout()}>
              <LogOut /> Sign out
            </Button>
          </div>
        </div>

        <div className="space-y-5">
          <form onSubmit={changePassword} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="size-4 text-violet" /> Change password</div>
            <p className="mt-1.5 text-xs text-muted-foreground">You will be signed out after the change.</p>
            <div className="mt-3 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="current">Current password</Label>
                <Input id="current" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new">New password</Label>
                <Input id="new" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Confirm new password</Label>
                <Input id="confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
              </div>
              {passwordError && <p className="text-xs text-red-400">{passwordError}</p>}
              <Button type="submit" size="sm" disabled={passwordBusy}>
                {passwordBusy ? <Loader2 className="animate-spin" /> : <KeyRound />} Update password
              </Button>
            </div>
          </form>

          <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-400"><AlertTriangle className="size-4" /> Delete account</div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              This permanently deletes your profile, sessions and every saved analysis, including
              reports. It cannot be undone.
            </p>
            <form onSubmit={deleteAccount} className="mt-3 space-y-2.5">
              <Input type="password" placeholder="Your password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required />
              <Input placeholder="Type DELETE to confirm" value={deletePhrase} onChange={(event) => setDeletePhrase(event.target.value)} required />
              {deleteError && <p className="text-xs text-red-400">{deleteError}</p>}
              <Button type="submit" variant="danger" size="sm" disabled={deleteBusy || deletePhrase !== "DELETE"}>
                {deleteBusy ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete my account
              </Button>
            </form>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold">Privacy and retention</h2>
            <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-muted-foreground">
              <li>• Text messages and transcripts are stored until you delete them.</li>
              <li>• Uploaded audio files are deleted after transcription.</li>
              <li>• No message content is sent to a third-party AI API.</li>
              <li>• Administrator analytics show counts, not your message contents.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
