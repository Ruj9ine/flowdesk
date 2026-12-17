import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { StatusDistribution } from "../components/StatusDistribution";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Input, Textarea } from "../components/ui/Field";
import { Card, CardHeader, PageHeader, ProgressBar } from "../components/ui/Layout";
import { ConfirmDialog } from "../components/ui/Modal";
import { ErrorState, PageSkeleton } from "../components/ui/States";
import { useToast } from "../components/ui/Toast";
import { useCurrentWorkspace } from "../features/workspace";
import { errorMessage, toApiError } from "../lib/api";
import { PRIORITY_LABEL } from "../lib/format";
import { useAnalytics, useDeleteWorkspace, useUpdateWorkspace } from "../lib/queries";
import { TASK_PRIORITIES } from "../lib/types";

function EditWorkspace({ wid, name, description }: { wid: string; name: string; description: string | null }) {
  const toast = useToast();
  const update = useUpdateWorkspace(wid);
  const [form, setForm] = useState({ name, description: description ?? "" });
  const [error, setError] = useState<string>();
  const dirty = form.name.trim() !== name || form.description.trim() !== (description ?? "");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setError("Name must contain at least 2 characters");
    update.mutate({ name: form.name.trim(), description: form.description.trim() || null }, { onSuccess: () => toast.success("Workspace updated"), onError: (er) => setError(toApiError(er).message) });
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4 p-5">
      <Input label="Workspace name" value={form.name} error={error} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(undefined); }} />
      <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <Button type="submit" loading={update.isPending} disabled={!dirty}>Save changes</Button>
    </form>
  );
}

export default function WorkspaceOverviewPage() {
  const { wid, workspace, can } = useCurrentWorkspace();
  const navigate = useNavigate();
  const toast = useToast();
  const analytics = useAnalytics(wid);
  const del = useDeleteWorkspace(wid);
  const [confirming, setConfirming] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  if (!workspace) return <PageSkeleton />;
  const a = analytics.data;
  const maxWeek = Math.max(1, ...(a?.throughput.flatMap((w) => [w.created, w.completed]) ?? [1]));
  const maxPriority = Math.max(1, ...(a ? TASK_PRIORITIES.map((p) => a.byPriority[p]) : [1]));

  return (
    <>
      <PageHeader title={workspace.name} description={workspace.description ?? "Workspace overview and analytics"} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Details" />
          {can.canEditWorkspace ? <EditWorkspace key={workspace.updatedAt} wid={wid} name={workspace.name} description={workspace.description} /> : (
            <dl className="space-y-2 p-5 text-sm"><div><dt className="text-muted">Name</dt><dd className="font-semibold">{workspace.name}</dd></div><div><dt className="text-muted">Description</dt><dd>{workspace.description ?? "—"}</dd></div><p className="pt-2 text-xs text-muted">Only admins can edit workspace details.</p></dl>
          )}
          <dl className="grid grid-cols-3 gap-2 border-t border-line p-5 text-center">
            {([["Members", workspace._count?.memberships], ["Projects", workspace._count?.projects], ["Tasks", workspace._count?.tasks]] as const).map(([l, v]) => <div key={l}><dd className="text-xl font-extrabold tabular-nums">{v ?? 0}</dd><dt className="text-xs text-muted">{l}</dt></div>)}
          </dl>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          {analytics.isLoading ? <PageSkeleton /> : analytics.error || !a ? <ErrorState message={errorMessage(analytics.error)} onRetry={() => void analytics.refetch()} /> : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Card className="p-5"><p className="text-xs font-medium text-muted">Completion rate</p><p className="mt-1 text-3xl font-extrabold tabular-nums">{a.completionRate}%</p><ProgressBar value={a.completionRate} className="mt-2" label="Completion rate" /></Card>
                <Card className="p-5"><p className="text-xs font-medium text-muted">Total tasks</p><p className="mt-1 text-3xl font-extrabold tabular-nums">{a.totalTasks}</p></Card>
                <Card className="p-5"><p className="text-xs font-medium text-muted">Overdue</p><p className={`mt-1 text-3xl font-extrabold tabular-nums ${a.overdue ? "text-rose-600" : ""}`}>{a.overdue}</p></Card>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <Card><CardHeader title="By status" /><div className="p-5"><StatusDistribution counts={a.byStatus} /></div></Card>
                <Card><CardHeader title="By priority" /><ul className="space-y-3 p-5">{TASK_PRIORITIES.map((p) => (
                  <li key={p} className="text-sm"><div className="mb-1 flex justify-between"><span>{PRIORITY_LABEL[p]}</span><span className="font-semibold tabular-nums">{a.byPriority[p]}</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(a.byPriority[p] / maxPriority) * 100}%` }} /></div></li>))}</ul></Card>
              </div>
              <Card>
                <CardHeader title="Weekly throughput" subtitle="Tasks created vs completed, last 8 weeks" />
                <div className="p-5">
                  <div className="flex h-40 items-end gap-2" role="img" aria-label="Weekly tasks created and completed">
                    {a.throughput.map((w) => (
                      <div key={w.weekStart} className="flex h-full flex-1 flex-col justify-end gap-1" title={`Week of ${w.weekStart}: ${w.created} created, ${w.completed} completed`}>
                        <div className="flex flex-1 items-end justify-center gap-1">
                          <div className="w-1/2 rounded-t bg-brand-300" style={{ height: `${(w.created / maxWeek) * 100}%` }} />
                          <div className="w-1/2 rounded-t bg-emerald-500" style={{ height: `${(w.completed / maxWeek) * 100}%` }} />
                        </div>
                        <span className="text-center text-[10px] text-muted">{w.weekStart.slice(5)}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 flex gap-4 text-xs text-muted"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-300" />Created</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-emerald-500" />Completed</span></p>
                </div>
              </Card>
              <Card>
                <CardHeader title="Team workload" subtitle="Assigned tasks per person" />
                {a.workload.length === 0 ? <p className="px-5 py-6 text-sm text-muted">Assign tasks to teammates to see workload here.</p> : (
                  <table className="w-full text-left text-sm"><thead className="border-b border-line text-xs uppercase tracking-wide text-muted"><tr><th className="px-5 py-2.5 font-semibold">Member</th><th className="px-3 py-2.5 font-semibold">Open</th><th className="px-3 py-2.5 font-semibold">Done</th><th className="px-5 py-2.5 font-semibold">Overdue</th></tr></thead>
                    <tbody className="divide-y divide-line">{a.workload.map((w) => <tr key={w.user.id}><td className="px-5 py-3"><span className="inline-flex items-center gap-2"><Avatar name={w.user.name} size="sm" />{w.user.name}</span></td><td className="px-3 py-3 tabular-nums">{w.open}</td><td className="px-3 py-3 tabular-nums">{w.done}</td><td className={`px-5 py-3 tabular-nums ${w.overdue ? "font-semibold text-rose-600" : ""}`}>{w.overdue}</td></tr>)}</tbody></table>
                )}
              </Card>
            </>
          )}

          {can.canDeleteWorkspace && (
            <Card className="border-rose-200">
              <CardHeader title="Danger zone" />
              <div className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="max-w-md text-sm text-muted">Deleting a workspace permanently removes all of its projects, tasks, comments and activity.</p><Button variant="danger" onClick={() => setConfirming(true)}>Delete workspace</Button></div>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog open={confirming} onClose={() => { setConfirming(false); setConfirmName(""); }} title="Delete workspace?" confirmLabel="Delete workspace" loading={del.isPending}
        message={<div className="space-y-3"><p>This can’t be undone. Type <strong>{workspace.name}</strong> to confirm.</p><Input label="Workspace name" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} /></div>}
        onConfirm={() => {
          if (confirmName.trim() !== workspace.name) return toast.error("The name doesn’t match");
          del.mutate({ confirmName }, { onSuccess: () => { toast.success("Workspace deleted"); navigate("/workspaces", { replace: true }); }, onError: (e) => toast.error(errorMessage(e)) });
        }} />
    </>
  );
}
