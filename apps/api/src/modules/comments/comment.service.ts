import type { WorkspaceRole } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { logActivity } from "../../lib/activity";
import { forbidden, notFound } from "../../lib/errors";
import { canDeleteOwned } from "../../lib/permissions";
import { publicUserSelect } from "../../lib/serializers";

const include = { author: { select: publicUserSelect } } as const;

async function assertTask(workspaceId: string, taskId: string) {
  const task = await prisma.task.findFirst({ where: { id: taskId, workspaceId }, select: { id: true, title: true } });
  if (!task) throw notFound("Task not found");
  return task;
}

export async function listComments(workspaceId: string, taskId: string, page: number, pageSize: number) {
  await assertTask(workspaceId, taskId);
  const [total, comments] = await Promise.all([
    prisma.comment.count({ where: { taskId } }),
    prisma.comment.findMany({ where: { taskId }, include, orderBy: { createdAt: "asc" }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return { total, comments };
}

export async function createComment(workspaceId: string, taskId: string, userId: string, content: string) {
  const task = await assertTask(workspaceId, taskId);
  return prisma.$transaction(async (tx) => {
    const comment = await tx.comment.create({ data: { taskId, authorId: userId, content }, include });
    await logActivity(tx, {
      workspaceId, actorId: userId, action: "comment.created", entityType: "comment", entityId: comment.id,
      metadata: { taskId, title: task.title },
    });
    return comment;
  });
}

async function loadOwned(workspaceId: string, taskId: string, commentId: string) {
  await assertTask(workspaceId, taskId);
  const comment = await prisma.comment.findFirst({ where: { id: commentId, taskId } });
  if (!comment) throw notFound("Comment not found");
  return comment;
}

export async function updateComment(workspaceId: string, taskId: string, commentId: string, userId: string, content: string) {
  const comment = await loadOwned(workspaceId, taskId, commentId);
  if (comment.authorId !== userId) throw forbidden("You can only edit your own comments");
  return prisma.comment.update({ where: { id: commentId }, data: { content }, include });
}

export async function deleteComment(
  workspaceId: string, taskId: string, commentId: string, userId: string, role: WorkspaceRole
) {
  const comment = await loadOwned(workspaceId, taskId, commentId);
  if (!canDeleteOwned(role, comment.authorId, userId)) throw forbidden("You can only delete your own comments");
  await prisma.comment.delete({ where: { id: commentId } });
}
