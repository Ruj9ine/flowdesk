import { ArrowRight, Building2, LogOut, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Button } from "../components/ui/Button";
import { Input, Textarea } from "../components/ui/Field";
import { Card, CardHeader } from "../components/ui/Layout";
import { Modal } from "../components/ui/Modal";
import { EmptyState, ErrorState, PageSkeleton } from "../components/ui/States";
import { useToast } from "../components/ui/Toast";
import { RoleBadge } from "../components/ui/Badge";
import { useAuth } from "../features/auth";
import { errorMessage, toApiError } from "../lib/api";
import { useAcceptInvitation, useCreateWorkspace, useDeclineInvitation, useMyInvitations, useWorkspaces } from "../lib/queries";

function CreateWorkspaceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateWorkspace();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string>();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Name must contain at least 2 characters");
    try {
      const { workspace } = await create.mutateAsync({ name: name.trim(), description: description.trim() || undefined });
      toast.success("Workspace created");
      onClose();
      navigate(`/w/${workspace.id}/dashboard`);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Create workspace" description="A workspace holds the projects and people of one team.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Workspace name" value={name} error={error} onChange={(e) => { setName(e.target.value); setError(undefined); }} placeholder="e.g. Acme Product Team" />
        <Textarea label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={create.isPending}>Create workspace</Button></div>
      </form>
    </Modal>
  );
}

export default function WorkspacesPage() {
  const { data: workspaces, isLoading, error, refetch } = useWorkspaces();
  const invites = useMyInvitations();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [creating, setCreating] = useState(false);

  return (
    <div className="min-h-full">
      <header className="flex h-16 items-center justify-between border-b border-line bg-white px-4 sm:px-8">
        <Logo />
        <div className="flex items-center gap-3 text-sm"><span className="hidden text-muted sm:inline">{user?.email}</span>
          <Button variant="ghost" size="sm" onClick={() => void logout().then(() => navigate("/login"))}><LogOut className="size-4" aria-hidden /> Sign out</Button></div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-extrabold tracking-tight">Your workspaces</h1><p className="mt-1 text-sm text-muted">Pick a workspace or create a new one.</p></div>
          <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> New workspace</Button>
        </div>

        {!!invites.data?.length && (
          <Card>
            <CardHeader title="Pending invitations" subtitle="You’ve been invited to join these workspaces" />
            <ul className="divide-y divide-line">
              {invites.data.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div><p className="text-sm font-semibold">{inv.workspace.name}</p><p className="text-xs text-muted">Invited by {inv.invitedBy.name} as <RoleBadge role={inv.role} /></p></div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" disabled={decline.isPending} onClick={() => decline.mutate(inv.id, { onError: (e) => toast.error(errorMessage(e)) })}>Decline</Button>
                    <Button size="sm" loading={accept.isPending} onClick={() => accept.mutate({ id: inv.id }, { onSuccess: (r) => { toast.success(`Joined ${inv.workspace.name}`); navigate(`/w/${r.workspaceId}/dashboard`); }, onError: (e) => toast.error(errorMessage(e)) })}>Accept</Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {isLoading ? <PageSkeleton /> : error ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} /> : !workspaces?.length ? (
          <EmptyState icon={Building2} title="Create your first workspace" action={<Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Create workspace</Button>}>
            Workspaces keep projects, tasks and teammates together. You can create as many as you need.
          </EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {workspaces.map((w) => (
              <li key={w.id}>
                <Link to={`/w/${w.id}/dashboard`} className="group block rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(15_26_46/0.04)] transition hover:border-brand-300 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-brand-100 font-bold text-brand-700">{w.name[0]!.toUpperCase()}</span>
                    <RoleBadge role={w.role} />
                  </div>
                  <h2 className="mt-3 truncate text-base font-bold">{w.name}</h2>
                  <p className="mt-0.5 text-xs text-muted">{w._count?.projects ?? 0} projects · {w._count?.memberships ?? 0} members</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">Open <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <CreateWorkspaceModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
