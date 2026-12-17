import type { WorkspaceRole } from "@prisma/client";
import { prisma, type Db } from "../../lib/prisma";
import { logActivity } from "../../lib/activity";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors";
import { canInviteAs, canRemoveMember } from "../../lib/permissions";
import { publicUserSelect } from "../../lib/serializers";
import { generateOpaqueToken, hashToken } from "../auth/token";

const INVITE_TTL_DAYS = 7;

export async function listMembers(workspaceId: string) {
  const rows = await prisma.membership.findMany({
    where: { workspaceId },
    orderBy: [{ joinedAt: "asc" }],
    include: { user: { select: publicUserSelect } },
  });
  return rows.map((m) => ({ ...m.user, userId: m.userId, role: m.role, joinedAt: m.joinedAt }));
}

async function countOwners(workspaceId: string, db: Db) {
  return db.membership.count({ where: { workspaceId, role: "OWNER" } });
}

export async function changeRole(workspaceId: string, actorId: string, targetUserId: string, role: WorkspaceRole) {
  return prisma.$transaction(async (tx) => {
    const target = await tx.membership.findUnique({
      where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
    });
    if (!target) throw notFound("Member not found");
    if (target.role === role) return target;
    if (target.role === "OWNER" && (await countOwners(workspaceId, tx)) <= 1) {
      throw badRequest("A workspace must keep at least one owner");
    }
    const updated = await tx.membership.update({ where: { id: target.id }, data: { role } });
    await logActivity(tx, {
      workspaceId,
      actorId,
      action: "member.role_changed",
      entityType: "member",
      entityId: targetUserId,
      metadata: { from: target.role, to: role },
    });
    return updated;
  });
}

export async function removeMember(
  workspaceId: string,
  actorId: string,
  actorRole: WorkspaceRole,
  targetUserId: string
) {
  return prisma.$transaction(async (tx) => {
    const target = await tx.membership.findUnique({
      where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
    });
    if (!target) throw notFound("Member not found");
    const self = targetUserId === actorId;
    if (!canRemoveMember(actorRole, target.role, self)) throw forbidden();
    if (target.role === "OWNER" && (await countOwners(workspaceId, tx)) <= 1) {
      throw badRequest("The last owner cannot leave or be removed. Transfer ownership or delete the workspace.");
    }
    // Their open work goes back to the pool rather than pointing at a non-member.
    await tx.task.updateMany({ where: { workspaceId, assigneeId: targetUserId }, data: { assigneeId: null } });
    await tx.membership.delete({ where: { id: target.id } });
    await logActivity(tx, {
      workspaceId,
      actorId,
      action: self ? "member.left" : "member.removed",
      entityType: "member",
      entityId: targetUserId,
    });
  });
}

// ---------------------------------------------------------------- invitations

export async function createInvitation(
  workspaceId: string,
  actor: { id: string; role: WorkspaceRole },
  input: { email: string; role: WorkspaceRole }
) {
  if (!canInviteAs(actor.role, input.role)) throw forbidden("You cannot invite someone with that role");

  const existingUser = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingUser) {
    const already = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: existingUser.id, workspaceId } },
    });
    if (already) throw conflict("This person is already a member of the workspace");
  }

  const token = generateOpaqueToken();
  const invitation = await prisma.$transaction(async (tx) => {
    await tx.invitation.deleteMany({ where: { workspaceId, email: input.email, acceptedAt: null } });
    const inv = await tx.invitation.create({
      data: {
        workspaceId,
        email: input.email,
        role: input.role,
        tokenHash: hashToken(token),
        invitedById: actor.id,
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000),
      },
      select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
    });
    await logActivity(tx, {
      workspaceId,
      actorId: actor.id,
      action: "member.invited",
      entityType: "invitation",
      entityId: inv.id,
      metadata: { email: input.email, role: input.role },
    });
    return inv;
  });
  // The raw token is returned exactly once; only its hash is stored.
  return { ...invitation, token };
}

export function listInvitations(workspaceId: string) {
  return prisma.invitation.findMany({
    where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
  });
}

export async function revokeInvitation(workspaceId: string, invitationId: string) {
  const res = await prisma.invitation.deleteMany({ where: { id: invitationId, workspaceId, acceptedAt: null } });
  if (res.count === 0) throw notFound("Invitation not found");
}

const invitationView = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
  workspace: { select: { id: true, name: true } },
  invitedBy: { select: { name: true } },
} as const;

export function listMyInvitations(userEmail: string) {
  return prisma.invitation.findMany({
    where: { email: userEmail, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: invitationView,
  });
}

export async function previewInvitation(token: string, userEmail: string) {
  const inv = await prisma.invitation.findUnique({ where: { tokenHash: hashToken(token) }, select: { ...invitationView, acceptedAt: true } });
  if (!inv || inv.acceptedAt || inv.expiresAt < new Date()) throw notFound("Invitation not found or expired");
  return { ...inv, matchesCurrentUser: inv.email === userEmail };
}

async function accept(where: { id?: string; tokenHash?: string }, user: { id: string; email: string }) {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invitation.findFirst({ where: { ...where, acceptedAt: null } });
    if (!inv || inv.expiresAt < new Date()) throw notFound("Invitation not found or expired");
    if (inv.email !== user.email) throw forbidden("This invitation was sent to a different email address");

    const existing = await tx.membership.findUnique({
      where: { userId_workspaceId: { userId: user.id, workspaceId: inv.workspaceId } },
    });
    if (!existing) {
      await tx.membership.create({ data: { userId: user.id, workspaceId: inv.workspaceId, role: inv.role } });
      await logActivity(tx, {
        workspaceId: inv.workspaceId,
        actorId: user.id,
        action: "member.joined",
        entityType: "member",
        entityId: user.id,
        metadata: { role: inv.role },
      });
    }
    await tx.invitation.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
    return { workspaceId: inv.workspaceId };
  });
}

export const acceptByToken = (token: string, user: { id: string; email: string }) =>
  accept({ tokenHash: hashToken(token) }, user);
export const acceptById = (id: string, user: { id: string; email: string }) => accept({ id }, user);

export async function declineInvitation(id: string, userEmail: string) {
  const res = await prisma.invitation.deleteMany({ where: { id, email: userEmail, acceptedAt: null } });
  if (res.count === 0) throw notFound("Invitation not found");
}
