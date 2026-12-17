import { MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../lib/cn";
import { formatDate, isOverdue } from "../lib/format";
import type { Task } from "../lib/types";
import { Avatar } from "./ui/Avatar";
import { PriorityBadge, StatusBadge } from "./ui/Badge";

export function DueDate({ task }: { task: Pick<Task, "dueDate" | "status"> }) {
  if (!task.dueDate) return <span className="text-muted">—</span>;
  const late = isOverdue(task.dueDate, task.status);
  return <span className={cn("whitespace-nowrap", late && "font-semibold text-rose-600")}>{formatDate(task.dueDate)}{late && " · overdue"}</span>;
}

export function TaskTable({ tasks, wid, showProject = true }: { tasks: Task[]; wid: string; showProject?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-line bg-paper/60 text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-5 py-2.5 font-semibold">Task</th>
            {showProject && <th className="px-3 py-2.5 font-semibold">Project</th>}
            <th className="px-3 py-2.5 font-semibold">Status</th>
            <th className="px-3 py-2.5 font-semibold">Priority</th>
            <th className="px-3 py-2.5 font-semibold">Assignee</th>
            <th className="px-5 py-2.5 font-semibold">Due</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tasks.map((t) => (
            <tr key={t.id} className="hover:bg-paper/50">
              <td className="px-5 py-3">
                <Link to={`/w/${wid}/tasks/${t.id}`} className="font-semibold hover:text-brand-700">{t.title}</Link>
                {t._count.comments > 0 && <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted"><MessageSquare className="size-3" aria-hidden />{t._count.comments}</span>}
              </td>
              {showProject && <td className="px-3 py-3 text-muted"><Link to={`/w/${wid}/projects/${t.projectId}`} className="hover:text-brand-700">{t.project.name}</Link></td>}
              <td className="px-3 py-3"><StatusBadge status={t.status} /></td>
              <td className="px-3 py-3"><PriorityBadge priority={t.priority} /></td>
              <td className="px-3 py-3">{t.assignee ? <span className="inline-flex items-center gap-2"><Avatar name={t.assignee.name} size="sm" />{t.assignee.name}</span> : <span className="text-muted">Unassigned</span>}</td>
              <td className="px-5 py-3"><DueDate task={t} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return <p className="px-5 py-3 text-xs text-muted">{total} {total === 1 ? "result" : "results"}</p>;
  return (
    <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
      <span className="text-xs text-muted">{total} results · page {page} of {totalPages}</span>
      <div className="flex gap-2">
        <button className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-paper disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-paper disabled:opacity-40" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
