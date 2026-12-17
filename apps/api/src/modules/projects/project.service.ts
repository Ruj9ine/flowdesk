import type { Prisma, ProjectStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { logActivity } from "../../lib/activity";
import { notFound } from "../../lib/errors";
import { publicUserSelect } from "../../lib/serializers";

export const progressOf = (total: number, done: number) => (total === 0 ? 0 : Math.round((done / total) * 100));

async function taskStats(workspaceId: string, projectIds: string[]) {
  const rows = await prisma.task.groupBy({
    by: ["projectId", "status"],
    where: { workspaceId, projectId: { in: projectIds } },
    _count: { _all: true },
  });
  const stats = new Map<string, { total: number; done: number; byStatus: Record<string, number> }>();
  for (const id of projectIds) stats.set(id, { total: 0, done: 0, byStatus: { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 } });
  for (const r of rows) {
    const s = stats.get(r.projectId)!;
    s.total += r._count._all;
    s.byStatus[r.status] = r._count._all;
    if (r.status === "DONE") s.done += r._count._all;
  }
  return stats;
}

const withStats = <P extends { id: string }>(p: P, stats: Awaited<ReturnType<typeof taskStats>>) => {
  const s = stats.get(p.id)!;
  return { ...p, taskCount: s.total, doneCount: s.done, taskStatusCounts: s.byStatus, progress: progressOf(s.total, s.done) };
};

const include = { createdBy: { select: publicUserSelect } } as const;

export async function listProjects(
  workspaceId: string,
  q: { page: number; pageSize: number; q?: string; status?: ProjectStatus[]; sort: string; order: "asc" | "desc" }
) {
  const where: Prisma.ProjectWhereInput = {
    workspaceId,
    ...(q.status?.length ? { status: { in: q.status } } : {}),
    ...(q.q ? { OR: [{ name: { contains: q.q, mode: "insensitive" } }, { description: { contains: q.q, mode: "insensitive" } }] } : {}),
  };
  const [total, projects] = await Promise.all([
    prisma.project.count({ where }),
    prisma.project.findMany({
      where,
      include,
      orderBy: { [q.sort]: q.order },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  const stats = await taskStats(workspaceId, projects.map((p) => p.id));
  return { total, projects: projects.map((p) => withStats(p, stats)) };
}

export async function getProject(workspaceId: string, projectId: string) {
  const project = await prisma.project.findFirst({ where: { id: projectId, workspaceId }, include });
  if (!project) throw notFound("Project not found");
  const stats = await taskStats(workspaceId, [project.id]);
  return withStats(project, stats);
}

export async function createProject(
  workspaceId: string,
  userId: string,
  input: { name: string; description?: string | null; status?: ProjectStatus; dueDate?: Date | null }
) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.create({ data: { ...input, workspaceId, createdById: userId }, include });
    await logActivity(tx, {
      workspaceId,
      actorId: userId,
      action: "project.created",
      entityType: "project",
      entityId: project.id,
      metadata: { name: project.name },
    });
    return { ...project, taskCount: 0, doneCount: 0, progress: 0 };
  });
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  userId: string,
  input: { name?: string; description?: string | null; status?: ProjectStatus; dueDate?: Date | null }
) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.project.findFirst({ where: { id: projectId, workspaceId } });
    if (!before) throw notFound("Project not found");
    const project = await tx.project.update({ where: { id: projectId }, data: input });
    const statusChanged = input.status && input.status !== before.status;
    await logActivity(tx, {
      workspaceId,
      actorId: userId,
      action: statusChanged ? "project.status_changed" : "project.updated",
      entityType: "project",
      entityId: projectId,
      metadata: statusChanged
        ? { name: project.name, from: before.status, to: project.status }
        : { name: project.name, fields: Object.keys(input) },
    });
  });
  return getProject(workspaceId, projectId);
}

export async function deleteProject(workspaceId: string, projectId: string, userId: string) {
  await prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({ where: { id: projectId, workspaceId } });
    if (!project) throw notFound("Project not found");
    await tx.project.delete({ where: { id: projectId } }); // tasks + comments cascade
    await logActivity(tx, {
      workspaceId,
      actorId: userId,
      action: "project.deleted",
      entityType: "project",
      entityId: projectId,
      metadata: { name: project.name },
    });
  });
}
