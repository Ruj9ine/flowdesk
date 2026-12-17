import { Check, Copy, LogOut, MailPlus, Trash2, UserMinus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar } from "../components/ui/Avatar";
import { RoleBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { FilterSelect, Input, Select } from "../components/ui/Field";
import { Card, CardHeader, PageHeader } from "../components/ui/Layout";
import { ConfirmDialog } from "../components/ui/Modal";
import { ErrorState, PageSkeleton } from "../components/ui/States";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../features/auth";
import { useCurrentWorkspace } from "../features/workspace";
import { errorMessage, toApiError } from "../lib/api";
import { formatDate, ROLE_LABEL } from "../lib/format";
import { canRemoveMember } from "../lib/permissions";
import { useChangeRole, useInvitations, useInvite, useMembers, useRemoveMember, useRevokeInvitation } from "../lib/queries";
import type { Member, Role } from "../lib/types";

export default function MembersPage() {
  const { wid, role, can } = useCurrentWorkspace();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const members = useMembers(wid);
  const invitations = useInvitations(wid, can.canInvite);
  const invite = useInvite(wid);
  const revoke = useRevokeInvitation(wid);
  const changeRole = useChangeRole(wid);
  const remove = useRemoveMember(wid);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("MEMBER");
  const [emailError, setEmailError] = useState<string>();
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [target, setTarget] = useState<Member | null>(null);

  function submitInvite(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setEmailError("Enter a valid email address");
    invite.mutate({ email: email.trim(), role: inviteRole }, {
      onSuccess: ({ invitation }) => { setLink({ email: invitation.email, url: `${window.location.origin}/invite/${invitation.token}` }); setEmail(""); setCopied(false); toast.success("Invitation created"); },
      onError: (err) => setEmailError(toApiError(err).message),
    });
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { toast.error("Couldn’t copy. Select the link and copy it manually."); }
  }

  if (members.isLoading) return <PageSkeleton />;
  if (members.error || !members.data) return <ErrorState message={errorMessage(members.error)} onRetry={() => void members.refetch()} />;
  const selfLeaving = target?.userId === user?.id;

  return (
    <>
      <PageHeader title="Members" description="People who can access this workspace and what they can do." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={`${members.data.length} ${members.data.length === 1 ? "member" : "members"}`} />
          <ul className="divide-y divide-line">
            {members.data.map((m) => {
              const self = m.userId === user?.id;
              return (
                <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5" data-testid="member-row">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={m.name} />
                    <div className="min-w-0"><p className="truncate text-sm font-semibold">{m.name}{self && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}</p><p className="truncate text-xs text-muted">{m.email} · joined {formatDate(m.joinedAt, true)}</p></div>
                  </div>
                  <div className="flex items-center gap-2">
                    {can.canChangeRoles ? (
                      <FilterSelect label={`Role for ${m.name}`} value={m.role} disabled={changeRole.isPending} onChange={(e) => changeRole.mutate({ userId: m.userId, role: e.target.value as Role }, { onSuccess: () => toast.success("Role updated"), onError: (er) => toast.error(errorMessage(er)) })}>
                        {(["OWNER", "ADMIN", "MEMBER"] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                      </FilterSelect>
                    ) : <RoleBadge role={m.role} />}
                    {canRemoveMember(role, m.role, self) && (
                      <Button variant="ghost" size="sm" onClick={() => setTarget(m)} aria-label={self ? "Leave workspace" : `Remove ${m.name}`}>{self ? <LogOut className="size-4" aria-hidden /> : <UserMinus className="size-4 text-rose-600" aria-hidden />}</Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6">
          {can.canInvite ? (
            <>
              <Card>
                <CardHeader title="Invite a teammate" subtitle="They must sign up with this email to accept." />
                <form onSubmit={submitInvite} noValidate className="space-y-3 p-5">
                  <Input label="Email" type="email" value={email} error={emailError} onChange={(e) => { setEmail(e.target.value); setEmailError(undefined); }} placeholder="teammate@company.com" />
                  <Select label="Role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)}>
                    <option value="MEMBER">Member</option>{can.canChangeRoles && <option value="ADMIN">Admin</option>}
                  </Select>
                  <Button type="submit" loading={invite.isPending} className="w-full"><MailPlus className="size-4" aria-hidden /> Create invitation</Button>
                </form>
                {link && (
                  <div className="border-t border-line p-5" data-testid="invite-link">
                    <p className="text-sm font-semibold">Share this link with {link.email}</p>
                    <p className="mt-0.5 text-xs text-muted">FlowDesk doesn’t send email. This link is shown once.</p>
                    <div className="mt-2 flex gap-2"><input readOnly aria-label="Invitation link" value={link.url} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 text-xs" />
                      <Button size="sm" variant="secondary" onClick={() => void copy(link.url)}>{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? "Copied" : "Copy"}</Button></div>
                  </div>
                )}
              </Card>
              <Card>
                <CardHeader title="Pending invitations" />
                {!invitations.data?.length ? <p className="px-5 py-6 text-sm text-muted">No pending invitations.</p> : (
                  <ul className="divide-y divide-line">{invitations.data.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 px-5 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{i.email}</p><p className="text-xs text-muted">{ROLE_LABEL[i.role]} · expires {formatDate(i.expiresAt)}</p></div>
                      <Button variant="ghost" size="sm" aria-label={`Revoke invitation for ${i.email}`} onClick={() => revoke.mutate(i.id, { onSuccess: () => toast.success("Invitation revoked"), onError: (er) => toast.error(errorMessage(er)) })}><Trash2 className="size-4 text-rose-600" aria-hidden /></Button></li>
                  ))}</ul>
                )}
              </Card>
            </>
          ) : <Card className="p-5 text-sm text-muted">Only workspace admins can invite people. Ask an admin if you need to add a teammate.</Card>}
        </div>
      </div>

      <ConfirmDialog open={!!target} onClose={() => setTarget(null)} loading={remove.isPending}
        title={selfLeaving ? "Leave this workspace?" : "Remove this member?"} confirmLabel={selfLeaving ? "Leave workspace" : "Remove member"}
        message={selfLeaving ? "You’ll lose access to its projects and tasks. Tasks assigned to you become unassigned." : <>{target?.name} will lose access to this workspace. Their assigned tasks become unassigned.</>}
        onConfirm={() => target && remove.mutate(target.userId, {
          onSuccess: () => { toast.success(selfLeaving ? "You left the workspace" : "Member removed"); setTarget(null); if (selfLeaving) navigate("/workspaces"); },
          onError: (e) => { toast.error(errorMessage(e)); setTarget(null); },
        })} />
    </>
  );
}
