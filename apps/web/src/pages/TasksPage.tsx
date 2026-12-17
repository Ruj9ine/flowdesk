import { ListTodo, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pagination, TaskTable } from "../components/TaskTable";
import { TaskFormModal } from "../components/TaskFormModal";
import { Button } from "../components/ui/Button";
import { FilterSelect } from "../components/ui/Field";
import { Card, PageHeader } from "../components/ui/Layout";
import { EmptyState, ErrorState, PageSkeleton } from "../components/ui/States";
import { useWid } from "../features/workspace";
import { errorMessage } from "../lib/api";
import { PRIORITY_LABEL, STATUS_LABEL } from "../lib/format";
import { useMembers, useProjects, useTasks } from "../lib/queries";
import { TASK_PRIORITIES, TASK_STATUSES } from "../lib/types";

const OPEN = "TODO,IN_PROGRESS,IN_REVIEW";

export default function TasksPage() {
  const wid = useWid();
  const [sp, setSp] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const get = (k: string) => sp.get(k) ?? "";
  const setParam = (k: string, v: string) => setSp((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== "page") n.delete("page"); return n; }, { replace: true });

  const params = { q: get("q"), status: get("status"), priority: get("priority"), assigneeId: get("assigneeId"), projectId: get("projectId"), overdue: get("overdue"), sort: get("sort") || "createdAt", order: get("order") || "desc", page: Number(get("page") || 1), pageSize: 20 };
  const { data, isLoading, error, refetch } = useTasks(wid, params);
  const members = useMembers(wid);
  const projects = useProjects(wid, { pageSize: 100, sort: "name", order: "asc" });
  const filtered = !!(params.q || params.status || params.priority || params.assigneeId || params.projectId || params.overdue);

  return (
    <>
      <PageHeader title="Tasks" description="Search, filter and sort every task in this workspace." actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> New task</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input aria-label="Search tasks" placeholder="Search tasks…" defaultValue={params.q} onChange={(e) => setParam("q", e.target.value)} className="h-9 w-56 max-w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25" />
        </div>
        <FilterSelect label="Filter by status" value={params.status} onChange={(e) => setParam("status", e.target.value)}>
          <option value="">All statuses</option><option value={OPEN}>Open (not done)</option>
          {TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </FilterSelect>
        <FilterSelect label="Filter by priority" value={params.priority} onChange={(e) => setParam("priority", e.target.value)}>
          <option value="">All priorities</option>{TASK_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </FilterSelect>
        <FilterSelect label="Filter by assignee" value={params.assigneeId} onChange={(e) => setParam("assigneeId", e.target.value)}>
          <option value="">Anyone</option><option value="me">Assigned to me</option><option value="unassigned">Unassigned</option>
          {members.data?.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
        </FilterSelect>
        <FilterSelect label="Filter by project" value={params.projectId} onChange={(e) => setParam("projectId", e.target.value)}>
          <option value="">All projects</option>{projects.data?.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </FilterSelect>
        <label className="flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px]"><input type="checkbox" checked={params.overdue === "true"} onChange={(e) => setParam("overdue", e.target.checked ? "true" : "")} /> Overdue only</label>
        <FilterSelect label="Sort tasks" value={`${params.sort}:${params.order}`} onChange={(e) => { const [s, o] = e.target.value.split(":"); setSp((p) => { const n = new URLSearchParams(p); n.set("sort", s!); n.set("order", o!); n.delete("page"); return n; }, { replace: true }); }}>
          <option value="createdAt:desc">Newest first</option><option value="createdAt:asc">Oldest first</option>
          <option value="dueDate:asc">Due date (soonest)</option><option value="dueDate:desc">Due date (latest)</option>
          <option value="priority:desc">Priority (high → low)</option><option value="title:asc">Title (A–Z)</option><option value="updatedAt:desc">Recently updated</option>
        </FilterSelect>
        {filtered && <Button variant="ghost" size="sm" onClick={() => setSp({}, { replace: true })}>Clear filters</Button>}
      </div>

      <Card>
        {isLoading ? <div className="p-5"><PageSkeleton /></div> : error || !data ? <div className="p-5"><ErrorState message={errorMessage(error)} onRetry={() => void refetch()} /></div> : data.tasks.length === 0 ? (
          <div className="p-5"><EmptyState icon={ListTodo} title={filtered ? "No tasks match your filters" : "No tasks yet"} action={filtered ? <Button variant="secondary" onClick={() => setSp({}, { replace: true })}>Clear filters</Button> : <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Create task</Button>}>{filtered ? "Try adjusting your search or filters." : "Tasks you create in any project will show up here."}</EmptyState></div>
        ) : (
          <><TaskTable tasks={data.tasks} wid={wid} /><Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={(n) => setParam("page", String(n))} /></>
        )}
      </Card>
      {creating && <TaskFormModal open onClose={() => setCreating(false)} wid={wid} />}
    </>
  );
}
