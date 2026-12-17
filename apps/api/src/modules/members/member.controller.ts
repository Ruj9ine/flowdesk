import type { Request, Response } from "express";
import { ok } from "../../lib/http";
import { parse } from "../../lib/errors";
import { assertCan } from "../../lib/permissions";
import { prisma } from "../../lib/prisma";
import { getCurrentUser } from "../auth/auth.service";
import * as service from "./member.service";
import { acceptByTokenSchema, inviteSchema, updateRoleSchema } from "./member.schemas";

const wid = (req: Request) => String(req.params.workspaceId);
const param = (req: Request, k: string) => String(req.params[k]);

export async function list(req: Request, res: Response) {
  ok(res, { members: await service.listMembers(wid(req)) });
}

export async function changeRole(req: Request, res: Response) {
  assertCan(req.membership!.role, "member:changeRole");
  const { role } = parse(updateRoleSchema, req.body);
  await service.changeRole(wid(req), req.userId!, param(req, "userId"), role);
  ok(res, { members: await service.listMembers(wid(req)) });
}

export async function remove(req: Request, res: Response) {
  // Role/self checks are resource-aware, so they live in the service.
  await service.removeMember(wid(req), req.userId!, req.membership!.role, param(req, "userId"));
  ok(res, { removed: true });
}

export async function invite(req: Request, res: Response) {
  assertCan(req.membership!.role, "member:invite");
  const input = parse(inviteSchema, req.body);
  const invitation = await service.createInvitation(wid(req), { id: req.userId!, role: req.membership!.role }, input);
  ok(res, { invitation }, 201);
}

export async function listInvitations(req: Request, res: Response) {
  assertCan(req.membership!.role, "member:invite");
  ok(res, { invitations: await service.listInvitations(wid(req)) });
}

export async function revokeInvitation(req: Request, res: Response) {
  assertCan(req.membership!.role, "member:invite");
  await service.revokeInvitation(wid(req), param(req, "invitationId"));
  ok(res, { revoked: true });
}

// ---- invitee-facing (not workspace scoped)

export async function myInvitations(req: Request, res: Response) {
  const user = await getCurrentUser(req.userId!);
  ok(res, { invitations: await service.listMyInvitations(user.email) });
}

export async function previewInvitation(req: Request, res: Response) {
  const user = await getCurrentUser(req.userId!);
  ok(res, { invitation: await service.previewInvitation(param(req, "token"), user.email) });
}

export async function acceptByToken(req: Request, res: Response) {
  const { token } = parse(acceptByTokenSchema, req.body);
  const user = await getCurrentUser(req.userId!);
  ok(res, await service.acceptByToken(token, user));
}

export async function acceptById(req: Request, res: Response) {
  const user = await getCurrentUser(req.userId!);
  ok(res, await service.acceptById(param(req, "id"), user));
}

export async function decline(req: Request, res: Response) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId! }, select: { email: true } });
  await service.declineInvitation(param(req, "id"), user.email);
  ok(res, { declined: true });
}
