import type { Membership } from "@prisma/client";
import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma";
import { notFound } from "../lib/errors";

declare global {
  namespace Express {
    interface Request {
      membership?: Membership;
    }
  }
}

/**
 * Tenant isolation gate. Every /workspaces/:workspaceId/* route passes through
 * here: the caller must be a member, otherwise the workspace "does not exist".
 * (404 rather than 403 avoids leaking which workspace ids are valid.)
 */
export const requireMembership: RequestHandler = async (req, _res, next) => {
  const workspaceId = String(req.params.workspaceId);
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId: req.userId!, workspaceId } },
  });
  if (!membership) return next(notFound("Workspace not found"));
  req.membership = membership;
  next();
};
