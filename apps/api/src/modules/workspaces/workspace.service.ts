import { prisma } from "../../lib/prisma";
import { logActivity } from "../../lib/activity";
import { badRequest, notFound } from "../../lib/errors";
import { uniqueSlug } from "../../lib/slug";
import type { WorkspaceRole } from "@prisma/client";

const counts = { select: { memberships: true, projects: true, tasks: true } } as const;

export async function createWorkspace(userId: string, input: { name: string; description?: string }) {
  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: input.name,
        description: input.description || null,
        slug: uniqueSlug(input.name),
        createdById: userId,
        memberships: { create: { userId, role: "OWNER" } },
      },
    });
    await logActivity(tx, {
      workspaceId: workspace.id,
      actorId: userId,
      action: "workspace.created",
      entityType: "workspace",
      entityId: workspace.id,
      metadata: { name: workspace.name },
    });
    return { ...workspace, role: "OWNER" as WorkspaceRole };
  });
}

export async function listWorkspaces(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    include: { workspace: { include: { _count: counts } } },
  });
  return memberships.map((m) => ({ ...m.workspace, role: m.role }));
}

export async function getWorkspace(workspaceId: string, role: WorkspaceRole) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { _count: counts },
  });
  if (!workspace) throw notFound("Workspace not found");
  return { ...workspace, role };
}

export async function updateWorkspace(
  workspaceId: string,
  actorId: string,
  data: { name?: string; description?: string | null }
) {
  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.update({ where: { id: workspaceId }, data });
    await logActivity(tx, {
      workspaceId,
      actorId,
      action: "workspace.updated",
      entityType: "workspace",
      entityId: workspaceId,
      metadata: { fields: Object.keys(data) },
    });
    return workspace;
  });
}

export async function deleteWorkspace(workspaceId: string, confirmName: string) {
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace) throw notFound("Workspace not found");
  if (confirmName.trim() !== workspace.name) {
    throw badRequest("Type the workspace name exactly to confirm deletion");
  }
  // Projects, tasks, comments, memberships and activity cascade.
  await prisma.workspace.delete({ where: { id: workspaceId } });
}
