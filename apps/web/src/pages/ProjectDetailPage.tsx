import { ArrowLeft, Columns3, ListTodo, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ProjectFormModal } from "../components/ProjectFormModal";
import { StatusDistribution } from "../components/StatusDistribution";
import { TaskFormModal } from "../components/TaskFormModal";
import { Pagination, TaskTable } from "../components/TaskTable";
import { ProjectStatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, PageHeader, ProgressBar } from "../components/ui/Layout";
import { ConfirmDialog } from "../components/ui/Modal";
import { EmptyState, ErrorState, PageSkeleton } from "../components/ui/States";
import { useToast } from "../components/ui/Toast";
import { useCurrentWorkspace } from "../features/workspace";
import { errorMessage } from "../lib/api";
import { formatDate } from "../lib/format";
import { useDeleteProject, useProject, useTasks } from "../lib/queries";

export default function ProjectDetailPage() {
  const { wid, can } = useCurrentWorkspace();
  const { projectId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const page = Number(sp.get("page") ?? 1);
  const project = useProject(wid, projectId);
  const tasks = useTasks(wid, { projectId, page, pageSize: 15, sort: "position", order: "asc" });
  const del = useDeleteProject(wid);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (project.isLoading) return <PageSkeleton />;
  if (project.error || !project.data) {
    return <div className="space-y-4"><ErrorState message={(project.error as { response?: { status?: number } })?.response?.status === 404 ? "This project doesn’t exist." : errorMessage(project.error)} onRetry={() => void project.refetch()} /><Link to={`/w/${wid}/projects`}><Button variant="secondary">Back to projects</Button></Link></div>;
  }
  const p = project.data;

  return (
    <>
      <PageHeader
        back={<Link to={`/w/${wid}/projects`} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden /> Projects</Link>}
        title={<span className="flex items-center gap-3">{p.name}<ProjectStatusBadge status={p.status} /></span>}
        description={p.description ?? undefined}
        actions={<>
          <Link to={`/w/${wid}/projects/${p.id}/board`}><Button variant="secondary"><Columns3 className="size-4" aria-hidden /> Board</Button></Link>
          <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-4" aria-hidden /> Edit</Button>
          {can.canDeleteProject && <Button variant="secondary" onClick={() => setConfirmDelete(true)} aria-label="Delete project"><Trash2 className="size-4 text-rose-600" aria-hidden /></Button>}
          <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> New task</Button>
        </>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Progress" />
          <div className="space-y-4 p-5">
            <div><div className="mb-1.5 flex items-baseline justify-between"><span className="text-3xl font-extrabold tabular-nums">{p.progress}%</span><span className="text-xs text-muted">{p.doneCount} of {p.taskCount} tasks done</span></div><ProgressBar value={p.progress} label="Project progress" /></div>
            {p.taskStatusCounts && <StatusDistribution counts={p.taskStatusCounts} />}
            <dl className="space-y-1.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Deadline</dt><dd className="font-semibold">{p.dueDate ? formatDate(p.dueDate, true) : "None"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Created by</dt><dd className="font-semibold">{p.createdBy?.name ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Created</dt><dd className="font-semibold">{formatDate(p.createdAt, true)}</dd></div>
            </dl>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Tasks" subtitle={`${p.taskCount} in this project`} />
          {tasks.isLoading ? <div className="p-5"><PageSkeleton /></div> : tasks.error || !tasks.data ? <div className="p-5"><ErrorState message={errorMessage(tasks.error)} onRetry={() => void tasks.refetch()} /></div> : tasks.data.tasks.length === 0 ? (
            <div className="p-5"><EmptyState icon={ListTodo} title="No tasks yet" action={<Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Add the first task</Button>}>Break the project into tasks and assign them to teammates.</EmptyState></div>
          ) : (
            <>
              <TaskTable tasks={tasks.data.tasks} wid={wid} showProject={false} />
              <Pagination page={tasks.data.meta.page} totalPages={tasks.data.meta.totalPages} total={tasks.data.meta.total} onPage={(n) => setSp({ page: String(n) })} />
            </>
          )}
        </Card>
      </div>

      {editing && <ProjectFormModal open onClose={() => setEditing(false)} wid={wid} project={p} />}
      {creating && <TaskFormModal open onClose={() => setCreating(false)} wid={wid} projectId={p.id} />}
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this project?" confirmLabel="Delete project" loading={del.isPending}
        message={<>This permanently deletes <strong>{p.name}</strong> along with its {p.taskCount} tasks and their comments. This can’t be undone.</>}
        onConfirm={() => del.mutate(p.id, { onSuccess: () => { toast.success("Project deleted"); navigate(`/w/${wid}/projects`); }, onError: (e) => { toast.error(errorMessage(e)); setConfirmDelete(false); } })} />
    </>
  );
}
