import { FolderPlus, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ProjectFormModal } from "../components/ProjectFormModal";
import { Pagination } from "../components/TaskTable";
import { ProjectStatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { FilterSelect } from "../components/ui/Field";
import { Card, PageHeader, ProgressBar } from "../components/ui/Layout";
import { EmptyState, ErrorState, PageSkeleton } from "../components/ui/States";
import { useWid } from "../features/workspace";
import { errorMessage } from "../lib/api";
import { formatDate, PROJECT_STATUS_LABEL } from "../lib/format";
import { useProjects } from "../lib/queries";
import { PROJECT_STATUSES } from "../lib/types";

export default function ProjectsPage() {
  const wid = useWid();
  const [sp, setSp] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const q = sp.get("q") ?? "";
  const status = sp.get("status") ?? "";
  const sort = sp.get("sort") ?? "createdAt";
  const page = Number(sp.get("page") ?? 1);
  const setParam = (k: string, v: string) => setSp((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== "page") n.delete("page"); return n; }, { replace: true });

  const { data, isLoading, error, refetch } = useProjects(wid, { q, status, sort, order: sort === "name" ? "asc" : "desc", page, pageSize: 12 });
  const filtered = !!(q || status);

  return (
    <>
      <PageHeader title="Projects" description="Everything your team is working on." actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> New project</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input aria-label="Search projects" placeholder="Search projects…" defaultValue={q} onChange={(e) => setParam("q", e.target.value)} className="h-9 w-64 max-w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25" />
        </div>
        <FilterSelect label="Filter by status" value={status} onChange={(e) => setParam("status", e.target.value)}>
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABEL[s]}</option>)}
        </FilterSelect>
        <FilterSelect label="Sort projects" value={sort} onChange={(e) => setParam("sort", e.target.value)}>
          <option value="createdAt">Newest</option><option value="updatedAt">Recently updated</option><option value="name">Name</option><option value="dueDate">Deadline</option>
        </FilterSelect>
      </div>

      {isLoading ? <PageSkeleton /> : error || !data ? <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} /> : data.projects.length === 0 ? (
        <EmptyState icon={FolderPlus} title={filtered ? "No projects match your filters" : "No projects yet"} action={filtered ? <Button variant="secondary" onClick={() => setSp({}, { replace: true })}>Clear filters</Button> : <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Create project</Button>}>
          {filtered ? "Try a different search or status." : "Projects group related tasks and track progress toward a goal."}
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.projects.map((p) => (
              <li key={p.id}>
                <Link to={`/w/${wid}/projects/${p.id}`} className="block h-full rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(15_26_46/0.04)] transition hover:border-brand-300 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2"><h2 className="truncate text-base font-bold">{p.name}</h2><ProjectStatusBadge status={p.status} /></div>
                  <p className="mt-1.5 line-clamp-2 min-h-10 text-sm text-muted">{p.description || "No description"}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted"><span>{p.doneCount}/{p.taskCount} tasks done</span><span className="font-semibold tabular-nums text-text">{p.progress}%</span></div>
                  <ProgressBar value={p.progress} className="mt-1.5" label={`${p.name} progress`} />
                  <p className="mt-3 text-xs text-muted">{p.dueDate ? `Due ${formatDate(p.dueDate, true)}` : "No deadline"}</p>
                </Link>
              </li>
            ))}
          </ul>
          <Card className="mt-4"><Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={(n) => setParam("page", String(n))} /></Card>
        </>
      )}
      {creating && <ProjectFormModal open onClose={() => setCreating(false)} wid={wid} />}
    </>
  );
}
