import { ArrowLeft, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { Card, CardHeader } from "../components/ui/Layout";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../features/auth";
import { api, toApiError } from "../lib/api";
import { LAST_WORKSPACE_KEY, storage } from "../lib/storage";
import type { User } from "../lib/types";

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [pwErrors, setPwErrors] = useState<{ currentPassword?: string; newPassword?: string }>({});
  const [savingPw, setSavingPw] = useState(false);
  const back = storage.get(LAST_WORKSPACE_KEY);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setNameError("Name must contain at least 2 characters");
    setSavingName(true);
    try {
      const res = await api.patch("/auth/me", { name: name.trim() });
      setUser(res.data.data.user as User);
      toast.success("Profile updated");
    } catch (err) { setNameError(toApiError(err).message); } finally { setSavingName(false); }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    const errs: typeof pwErrors = {};
    if (!pw.currentPassword) errs.currentPassword = "Enter your current password";
    if (pw.newPassword.length < 8 || !/[A-Za-z]/.test(pw.newPassword) || !/\d/.test(pw.newPassword)) errs.newPassword = "Use at least 8 characters with a letter and a number";
    setPwErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingPw(true);
    try {
      await api.post("/auth/me/password", pw);
      setPw({ currentPassword: "", newPassword: "" });
      toast.success("Password changed. Other devices were signed out.");
    } catch (err) {
      const apiErr = toApiError(err);
      setPwErrors(apiErr.status === 400 ? { currentPassword: apiErr.message } : { newPassword: apiErr.fieldErrors?.newPassword?.[0] ?? apiErr.message });
    } finally { setSavingPw(false); }
  }

  return (
    <div className="min-h-full">
      <header className="flex h-16 items-center justify-between border-b border-line bg-white px-4 sm:px-8"><Logo />
        <Link to={back ? `/w/${back}/dashboard` : "/workspaces"} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden /> Back to app</Link></header>
      <main className="mx-auto max-w-2xl space-y-6 p-4 sm:p-8">
        <div><h1 className="text-2xl font-extrabold tracking-tight">Account settings</h1><p className="mt-1 text-sm text-muted">Manage your profile and security.</p></div>
        <Card>
          <CardHeader title="Profile" />
          <form onSubmit={saveName} noValidate className="space-y-4 p-5">
            <div className="flex items-center gap-4"><Avatar name={user?.name ?? "?"} size="lg" /><div><p className="font-semibold">{user?.name}</p><p className="text-sm text-muted">{user?.email}</p></div></div>
            <Input label="Full name" value={name} error={nameError} onChange={(e) => { setName(e.target.value); setNameError(undefined); }} />
            <Input label="Email" value={user?.email ?? ""} disabled hint="Email can’t be changed." readOnly />
            <Button type="submit" loading={savingName} disabled={name.trim() === user?.name}>Save profile</Button>
          </form>
        </Card>
        <Card>
          <CardHeader title="Change password" />
          <form onSubmit={savePassword} noValidate className="space-y-4 p-5">
            <Input label="Current password" type="password" autoComplete="current-password" value={pw.currentPassword} error={pwErrors.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            <Input label="New password" type="password" autoComplete="new-password" value={pw.newPassword} error={pwErrors.newPassword} hint="At least 8 characters, with a letter and a number." onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            <Button type="submit" loading={savingPw}>Update password</Button>
          </form>
        </Card>
        <Card><CardHeader title="Session" /><div className="flex items-center justify-between gap-3 p-5"><p className="text-sm text-muted">Sign out of FlowDesk on this device.</p><Button variant="secondary" onClick={() => void logout().then(() => navigate("/login"))}><LogOut className="size-4" aria-hidden /> Sign out</Button></div></Card>
      </main>
    </div>
  );
}
