import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { ok, pageMeta } from "../../lib/http";
import { parse } from "../../lib/errors";
import { paginationQuery } from "../../lib/schemas";
import { prisma } from "../../lib/prisma";
import { publicUserSelect } from "../../lib/serializers";

const query = paginationQuery.extend({
  entityType: z.enum(["workspace", "member", "project", "task", "comment", "invitation"]).optional(),
  entityId: z.string().optional(),
});

export const activityRouter = Router({ mergeParams: true });

activityRouter.get("/", async (req: Request, res: Response) => {
  const workspaceId = String(req.params.workspaceId);
  const q = parse(query, req.query);
  const where = { workspaceId, ...(q.entityType ? { entityType: q.entityType } : {}), ...(q.entityId ? { entityId: q.entityId } : {}) };
  const [total, activity] = await Promise.all([
    prisma.activity.count({ where }),
    prisma.activity.findMany({
      where,
      include: { actor: { select: publicUserSelect } },
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  ok(res, { activity }, 200, pageMeta(q.page, q.pageSize, total));
});
