import { AlertTriangle, CheckCircle2, FolderKanban, FolderOpen, ListChecks, UserCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { ActivityList } from "../components/ActivityList";
import { StatusDistribution } from "../components/StatusDistribution";
import { PriorityBadge } from "../components/ui/Badge";
import { Card, CardHeader, PageHeader, ProgressBar } from "../components/ui/Layout";
import { ErrorState, PageSkeleton } from "../components/ui/States";
import { Button } from "../components/ui/Button";
import { useAuth } from "../features/auth";
import { useWid } from "../features/workspace";
import { errorMessage } from "../lib/api";
import { cn } from "../lib/cn";
import { formatDate } from "../lib/format";
import { useDashboard } from "../lib/queries";

function Stat({ label, value, icon: Icon, tone = "brand", to }: { label: string; value: number; icon: LucideIcon; tone?: "brand" | "emerald" | "rose" | "slate"; to?: string }) {
  const tones = { brand: "bg-brand-50 text-brand-600", emerald: "bg-emerald-50 text-emerald-600", rose: "bg-rose-50 text-rose-600", slate: "bg-slate-100 text-slate-600" };
  const body = (
    <div className="flex items-center gap-4 p-5">
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tones[tone])}><Icon className="size-5" aria-hidden /></span>
      <div><p className="text-2xl font-extrabold tabular-nums leading-none">{value}</p><p className="mt-1.5 text-xs font-medium text-muted">{label}</p></div>
    </div>
  );
  return <Card as="div" className={cn(to && "transition hover:border-brand-300 hover:shadow-md")}>{to ? <Link to={to} className="block">{body}</Link> : body}</Card>;
}

export default function DashboardPage() {
  const wid = useWid();
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useDashboard(wid);

  if (isLoading) return <PageSkeleton />;
  if (error || !data) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />;
  const { projects, tasks } = data;

  return (
    <>
      <PageHeader title={`Welcome back, ${user?.name.split(" ")[0] ?? ""}`} description="Here’s where your workspace stands today." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Total projects" value={projects.total} icon={FolderKanban} to={`/w/${wid}/projects`} />
        <Stat label="Active projects" value={projects.active} icon={FolderOpen} to={`/w/${wid}/projects?status=ACTIVE`} />
        <Stat label="Completed projects" value={projects.completed} icon={CheckCircle2} tone="emerald" to={`/w/${wid}/projects?status=COMPLETED`} />
        <Stat label="Total tasks" value={tasks.total} icon={ListChecks} tone="slate" to={`/w/${wid}/tasks`} />
        <Stat label="Assigned to me (open)" value={tasks.assignedToMe} icon={UserCheck} to={`/w/${wid}/tasks?assigneeId=me&status=TODO,IN_PROGRESS,IN_REVIEW`} />
        <Stat label="Overdue tasks" value={tasks.overdue} icon={AlertTriangle} tone={tasks.overdue ? "rose" : "slate"} to={`/w/${wid}/tasks?overdue=true`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Task status" subtitle={`${tasks.total} tasks in total`} />
          <div className="p-5"><StatusDistribution counts={tasks.byStatus} /></div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Project progress" subtitle="Share of tasks done in active projects" action={<Link to={`/w/${wid}/projects`} className="text-sm font-semibold text-brand-700 hover:underline">All projects</Link>} />
          {data.projectProgress.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">No active projects. <Link className="font-semibold text-brand-700 hover:underline" to={`/w/${wid}/projects`}>Create one</Link> to start tracking progress.</div>
          ) : (
            <ul className="divide-y divide-line">
              {data.projectProgress.map((p) => (
                <li key={p.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <Link to={`/w/${wid}/projects/${p.id}`} className="truncate font-semibold hover:text-brand-700">{p.name}</Link>
                    <span className="shrink-0 text-xs text-muted tabular-nums">{p.doneCount}/{p.taskCount} tasks · {p.progress}%</span>
                  </div>
                  <ProgressBar value={p.progress} className="mt-2" label={`${p.name} progress`} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader title="Upcoming deadlines" subtitle="Open tasks due in the next 14 days" />
          {data.upcomingDeadlines.length === 0 ? <p className="px-5 py-6 text-sm text-muted">Nothing due soon.</p> : (
            <ul className="divide-y divide-line">
              {data.upcomingDeadlines.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0"><Link to={`/w/${wid}/tasks/${t.id}`} className="block truncate text-sm font-semibold hover:text-brand-700">{t.title}</Link><p className="truncate text-xs text-muted">{t.project.name} · {formatDate(t.dueDate)}</p></div>
                  <PriorityBadge priority={t.priority} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Recent activity" />
          <ActivityList items={data.recentActivity} />
        </Card>
      </div>
      {tasks.total === 0 && projects.total === 0 && (
        <p className="mt-6 text-center text-sm text-muted">Start by creating your first project. <Link to={`/w/${wid}/projects`}><Button size="sm" variant="secondary" className="ml-2">Create project</Button></Link></p>
      )}
    </>
  );
}
