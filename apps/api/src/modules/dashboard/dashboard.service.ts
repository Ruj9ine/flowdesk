import { Prisma, type TaskPriority, type TaskStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { publicUserSelect } from "../../lib/serializers";
import { progressOf } from "../projects/project.service";

const STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
const PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

const zeroed = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

async function statusAndPriorityCounts(workspaceId: string) {
  const [byStatusRows, byPriorityRows] = await Promise.all([
    prisma.task.groupBy({ by: ["status"], where: { workspaceId }, _count: { _all: true } }),
    prisma.task.groupBy({ by: ["priority"], where: { workspaceId }, _count: { _all: true } }),
  ]);
  const byStatus = zeroed(STATUSES);
  const byPriority = zeroed(PRIORITIES);
  byStatusRows.forEach((r) => (byStatus[r.status] = r._count._all));
  byPriorityRows.forEach((r) => (byPriority[r.priority] = r._count._all));
  return { byStatus, byPriority, total: Object.values(byStatus).reduce((a, b) => a + b, 0) };
}

async function projectProgress(workspaceId: string, onlyActive: boolean, limit?: number) {
  const projects = await prisma.project.findMany({
    where: { workspaceId, ...(onlyActive ? { status: "ACTIVE" } : {}) },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, name: true, status: true, dueDate: true },
  });
  const rows = await prisma.task.groupBy({
    by: ["projectId", "status"],
    where: { workspaceId, projectId: { in: projects.map((p) => p.id) } },
    _count: { _all: true },
  });
  return projects.map((p) => {
    const mine = rows.filter((r) => r.projectId === p.id);
    const total = mine.reduce((a, r) => a + r._count._all, 0);
    const done = mine.find((r) => r.status === "DONE")?._count._all ?? 0;
    return { ...p, taskCount: total, doneCount: done, progress: progressOf(total, done) };
  });
}

export async function getDashboard(workspaceId: string, userId: string) {
  const now = new Date();
  const horizon = new Date(now.getTime() + 14 * 86_400_000);

  const [projectRows, counts, assignedToMe, overdue, upcoming, recentActivity, progress] = await Promise.all([
    prisma.project.groupBy({ by: ["status"], where: { workspaceId }, _count: { _all: true } }),
    statusAndPriorityCounts(workspaceId),
    prisma.task.count({ where: { workspaceId, assigneeId: userId, status: { not: "DONE" } } }),
    prisma.task.count({ where: { workspaceId, dueDate: { lt: now }, status: { not: "DONE" } } }),
    prisma.task.findMany({
      where: { workspaceId, dueDate: { gte: now, lte: horizon }, status: { not: "DONE" } },
      orderBy: { dueDate: "asc" },
      take: 8,
      select: {
        id: true, title: true, dueDate: true, priority: true, status: true, projectId: true,
        project: { select: { name: true } }, assignee: { select: publicUserSelect },
      },
    }),
    prisma.activity.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { actor: { select: publicUserSelect } },
    }),
    projectProgress(workspaceId, true, 6),
  ]);

  const p = zeroed(["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"] as const);
  projectRows.forEach((r) => (p[r.status] = r._count._all));

  return {
    projects: { total: Object.values(p).reduce((a, b) => a + b, 0), active: p.ACTIVE, completed: p.COMPLETED, onHold: p.ON_HOLD, archived: p.ARCHIVED },
    tasks: {
      total: counts.total,
      completed: counts.byStatus.DONE,
      assignedToMe,
      overdue,
      byStatus: counts.byStatus,
    },
    upcomingDeadlines: upcoming,
    recentActivity,
    projectProgress: progress,
  };
}

function lastWeeks(n: number) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // Monday (matches date_trunc('week'))
  return Array.from({ length: n }, (_, i) => new Date(d.getTime() - (n - 1 - i) * 7 * 86_400_000));
}

export async function getAnalytics(workspaceId: string) {
  const now = new Date();
  const weeks = lastWeeks(8);
  const since = weeks[0];

  const [counts, overdue, progress, workloadRows, members, createdRows, completedRows] = await Promise.all([
    statusAndPriorityCounts(workspaceId),
    prisma.task.count({ where: { workspaceId, dueDate: { lt: now }, status: { not: "DONE" } } }),
    projectProgress(workspaceId, false),
    prisma.task.groupBy({ by: ["assigneeId", "status"], where: { workspaceId, assigneeId: { not: null } }, _count: { _all: true } }),
    prisma.membership.findMany({ where: { workspaceId }, include: { user: { select: publicUserSelect } } }),
    prisma.$queryRaw<{ week: Date; count: number }[]>(Prisma.sql`
      SELECT date_trunc('week', "createdAt") AS week, COUNT(*)::int AS count
      FROM "Task" WHERE "workspaceId" = ${workspaceId} AND "createdAt" >= ${since} GROUP BY 1`),
    prisma.$queryRaw<{ week: Date; count: number }[]>(Prisma.sql`
      SELECT date_trunc('week', "completedAt") AS week, COUNT(*)::int AS count
      FROM "Task" WHERE "workspaceId" = ${workspaceId} AND "completedAt" >= ${since} GROUP BY 1`),
  ]);

  const overdueByAssignee = await prisma.task.groupBy({
    by: ["assigneeId"],
    where: { workspaceId, assigneeId: { not: null }, dueDate: { lt: now }, status: { not: "DONE" } },
    _count: { _all: true },
  });

  const workload = members
    .map((m) => {
      const mine = workloadRows.filter((r) => r.assigneeId === m.userId);
      const done = mine.find((r) => r.status === "DONE")?._count._all ?? 0;
      const total = mine.reduce((a, r) => a + r._count._all, 0);
      return {
        user: m.user,
        open: total - done,
        done,
        overdue: overdueByAssignee.find((r) => r.assigneeId === m.userId)?._count._all ?? 0,
      };
    })
    .filter((w) => w.open + w.done > 0)
    .sort((a, b) => b.open - a.open);

  const bucket = (rows: { week: Date; count: number }[], w: Date) =>
    rows.find((r) => new Date(r.week).getTime() === w.getTime())?.count ?? 0;

  return {
    completionRate: progressOf(counts.total, counts.byStatus.DONE),
    totalTasks: counts.total,
    byStatus: counts.byStatus,
    byPriority: counts.byPriority,
    overdue,
    projectProgress: progress,
    workload,
    throughput: weeks.map((w) => ({
      weekStart: w.toISOString().slice(0, 10),
      created: bucket(createdRows, w),
      completed: bucket(completedRows, w),
    })),
  };
}
