import type { Prisma, TaskPriority, TaskStatus } from "@prisma/client";
import { prisma, type Tx } from "../../lib/prisma";
import { logActivity } from "../../lib/activity";
import { badRequest, forbidden, notFound } from "../../lib/errors";
import { canDeleteOwned } from "../../lib/permissions";
import { publicUserSelect } from "../../lib/serializers";
import type { WorkspaceRole } from "@prisma/client";

const GAP = 1000;

const include = {
  assignee: { select: publicUserSelect },
  createdBy: { select: publicUserSelect },
  project: { select: { id: true, name: true } },
  _count: { select: { comments: true } },
} as const;

async function assertAssignee(workspaceId: string, assigneeId: string | null | undefined) {
  if (!assigneeId) return;
  const m = await prisma.membership.findUnique({ where: { userId_workspaceId: { userId: assigneeId, workspaceId } } });
  if (!m) throw badRequest("Assignee must be a member of this workspace");
}

export async function listTasks(
  workspaceId: string,
  userId: string,
  q: {
    page: number; pageSize: number; projectId?: string; q?: string; status?: TaskStatus[]; priority?: TaskPriority[];
    assigneeId?: string; overdue?: "true" | "false"; dueBefore?: Date; dueAfter?: Date; sort: string; order: "asc" | "desc";
  }
) {
  const and: Prisma.TaskWhereInput[] = [];
  if (q.q) and.push({ OR: [{ title: { contains: q.q, mode: "insensitive" } }, { description: { contains: q.q, mode: "insensitive" } }] });
  if (q.overdue === "true") and.push({ dueDate: { lt: new Date() }, status: { not: "DONE" } });
  if (q.dueBefore || q.dueAfter) and.push({ dueDate: { ...(q.dueBefore ? { lte: q.dueBefore } : {}), ...(q.dueAfter ? { gte: q.dueAfter } : {}) } });

  const where: Prisma.TaskWhereInput = {
    workspaceId,
    ...(q.projectId ? { projectId: q.projectId } : {}),
    ...(q.status?.length ? { status: { in: q.status } } : {}),
    ...(q.priority?.length ? { priority: { in: q.priority } } : {}),
    ...(q.assigneeId === "me" ? { assigneeId: userId } : q.assigneeId === "unassigned" ? { assigneeId: null } : q.assigneeId ? { assigneeId: q.assigneeId } : {}),
    ...(and.length ? { AND: and } : {}),
  };

  const orderBy: Prisma.TaskOrderByWithRelationInput[] = [{ [q.sort]: q.order }];
  if (q.sort !== "createdAt") orderBy.push({ createdAt: "desc" });

  const [total, tasks] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.findMany({ where, include, orderBy, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
  ]);
  return { total, tasks };
}

export async function getTask(workspaceId: string, taskId: string) {
  const task = await prisma.task.findFirst({ where: { id: taskId, workspaceId }, include });
  if (!task) throw notFound("Task not found");
  return task;
}

async function endPosition(tx: Tx, projectId: string, status: TaskStatus) {
  const last = await tx.task.findFirst({ where: { projectId, status }, orderBy: { position: "desc" }, select: { position: true } });
  return (last?.position ?? 0) + GAP;
}

export async function createTask(
  workspaceId: string,
  userId: string,
  input: {
    projectId: string; title: string; description?: string | null; status?: TaskStatus;
    priority?: TaskPriority; assigneeId?: string | null; dueDate?: Date | null;
  }
) {
  await assertAssignee(workspaceId, input.assigneeId);
  const id = await prisma.$transaction(async (tx) => {
    const project = await tx.project.findFirst({ where: { id: input.projectId, workspaceId } });
    if (!project) throw badRequest("Project not found in this workspace");
    const status = input.status ?? "TODO";
    const task = await tx.task.create({
      data: {
        ...input,
        status,
        workspaceId,
        createdById: userId,
        position: await endPosition(tx, input.projectId, status),
        completedAt: status === "DONE" ? new Date() : null,
      },
    });
    await logActivity(tx, {
      workspaceId, actorId: userId, action: "task.created", entityType: "task", entityId: task.id,
      metadata: { title: task.title, project: project.name },
    });
    if (task.assigneeId) {
      await logActivity(tx, {
        workspaceId, actorId: userId, action: "task.assigned", entityType: "task", entityId: task.id,
        metadata: { title: task.title, to: task.assigneeId },
      });
    }
    return task.id;
  });
  return getTask(workspaceId, id);
}

export async function updateTask(
  workspaceId: string,
  taskId: string,
  userId: string,
  input: {
    title?: string; description?: string | null; status?: TaskStatus; priority?: TaskPriority;
    assigneeId?: string | null; dueDate?: Date | null;
  }
) {
  await assertAssignee(workspaceId, input.assigneeId);
  await prisma.$transaction(async (tx) => {
    const before = await tx.task.findFirst({ where: { id: taskId, workspaceId } });
    if (!before) throw notFound("Task not found");

    const data: Prisma.TaskUncheckedUpdateInput = { ...input };
    const statusChanged = input.status !== undefined && input.status !== before.status;
    if (statusChanged) {
      data.completedAt = input.status === "DONE" ? new Date() : null;
      data.position = await endPosition(tx, before.projectId, input.status!);
    }
    const task = await tx.task.update({ where: { id: taskId }, data });

    const meta = { title: task.title };
    if (statusChanged) {
      await logActivity(tx, {
        workspaceId, actorId: userId, action: "task.status_changed", entityType: "task", entityId: taskId,
        metadata: { ...meta, from: before.status, to: task.status },
      });
    }
    if (input.assigneeId !== undefined && input.assigneeId !== before.assigneeId) {
      await logActivity(tx, {
        workspaceId, actorId: userId, action: input.assigneeId ? "task.assigned" : "task.unassigned",
        entityType: "task", entityId: taskId, metadata: { ...meta, from: before.assigneeId, to: input.assigneeId },
      });
    }
    const other = Object.keys(input).filter((k) => !["status", "assigneeId"].includes(k));
    if (other.length) {
      await logActivity(tx, {
        workspaceId, actorId: userId, action: "task.updated", entityType: "task", entityId: taskId,
        metadata: { ...meta, fields: other },
      });
    }
  });
  return getTask(workspaceId, taskId);
}

/** Kanban: change column and/or order. Persists a fractional position. */
export async function moveTask(
  workspaceId: string,
  taskId: string,
  userId: string,
  input: { status: TaskStatus; beforeTaskId?: string | null }
) {
  await prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({ where: { id: taskId, workspaceId } });
    if (!task) throw notFound("Task not found");

    const loadColumn = () =>
      tx.task.findMany({
        where: { projectId: task.projectId, status: input.status, id: { not: taskId } },
        orderBy: { position: "asc" },
        select: { id: true, position: true },
      });
    let column = await loadColumn();

    let position: number;
    if (!input.beforeTaskId) {
      position = (column.at(-1)?.position ?? 0) + GAP;
    } else {
      let idx = column.findIndex((t) => t.id === input.beforeTaskId);
      if (idx === -1) throw badRequest("beforeTaskId is not in the destination column");
      const gap = column[idx].position - (column[idx - 1]?.position ?? column[idx].position - GAP);
      if (gap < 0.001) {
        // Precision exhausted: renumber the column, then recompute.
        await Promise.all(column.map((t, i) => tx.task.update({ where: { id: t.id }, data: { position: (i + 1) * GAP } })));
        column = await loadColumn();
        idx = column.findIndex((t) => t.id === input.beforeTaskId);
      }
      const prev = column[idx - 1]?.position;
      position = prev === undefined ? column[idx].position - GAP : (prev + column[idx].position) / 2;
    }

    const statusChanged = input.status !== task.status;
    await tx.task.update({
      where: { id: taskId },
      data: {
        status: input.status,
        position,
        ...(statusChanged ? { completedAt: input.status === "DONE" ? new Date() : null } : {}),
      },
    });
    if (statusChanged) {
      await logActivity(tx, {
        workspaceId, actorId: userId, action: "task.status_changed", entityType: "task", entityId: taskId,
        metadata: { title: task.title, from: task.status, to: input.status },
      });
    }
  });
  return getTask(workspaceId, taskId);
}

export async function deleteTask(workspaceId: string, taskId: string, userId: string, role: WorkspaceRole) {
  await prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({ where: { id: taskId, workspaceId } });
    if (!task) throw notFound("Task not found");
    if (!canDeleteOwned(role, task.createdById, userId)) {
      throw forbidden("Only the task creator or a workspace admin can delete this task");
    }
    await tx.task.delete({ where: { id: taskId } });
    await logActivity(tx, {
      workspaceId, actorId: userId, action: "task.deleted", entityType: "task", entityId: taskId,
      metadata: { title: task.title },
    });
  });
}
