import { ArrowLeft, List } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { KanbanBoard } from "../components/KanbanBoard";
import { TaskFormModal } from "../components/TaskFormModal";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/Layout";
import { ErrorState, PageSkeleton } from "../components/ui/States";
import { useToast } from "../components/ui/Toast";
import { useWid } from "../features/workspace";
import { errorMessage } from "../lib/api";
import { useMoveTask, useProject, useTasks } from "../lib/queries";
import type { TaskStatus } from "../lib/types";

export default function BoardPage() {
  const wid = useWid();
  const { projectId } = useParams();
  const toast = useToast();
  const project = useProject(wid, projectId);
  const tasks = useTasks(wid, { projectId, pageSize: 200, sort: "position", order: "asc" });
  const move = useMoveTask(wid);
  const [adding, setAdding] = useState<TaskStatus | null>(null);

  if (project.isLoading || tasks.isLoading) return <PageSkeleton />;
  if (project.error || !project.data) return <ErrorState message={errorMessage(project.error)} onRetry={() => void project.refetch()} />;
  if (tasks.error || !tasks.data) return <ErrorState message={errorMessage(tasks.error)} onRetry={() => void tasks.refetch()} />;

  return (
    <>
      <PageHeader
        back={<Link to={`/w/${wid}/projects/${project.data.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden /> {project.data.name}</Link>}
        title="Board"
        description="Drag cards between columns or use the card menu. Changes are saved instantly."
        actions={<Link to={`/w/${wid}/projects/${project.data.id}`}><Button variant="secondary"><List className="size-4" aria-hidden /> List view</Button></Link>}
      />
      {tasks.data.meta.total > tasks.data.tasks.length && <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Showing the first {tasks.data.tasks.length} of {tasks.data.meta.total} tasks. Use the list view to see the rest.</p>}
      <KanbanBoard
        tasks={tasks.data.tasks}
        wid={wid}
        onAdd={setAdding}
        onMove={(id, status, beforeTaskId) =>
          move.mutate({ id, status, beforeTaskId }, { onError: (e) => { toast.error(`Couldn’t move task: ${errorMessage(e)}`); void tasks.refetch(); } })}
      />
      {adding && <TaskFormModal open onClose={() => setAdding(null)} wid={wid} projectId={project.data.id} defaultStatus={adding} />}
    </>
  );
}
