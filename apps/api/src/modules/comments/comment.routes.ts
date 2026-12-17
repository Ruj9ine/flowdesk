import { Router } from "express";
import { z } from "zod";
import type { Request, Response } from "express";
import { ok, pageMeta } from "../../lib/http";
import { parse } from "../../lib/errors";
import { paginationQuery } from "../../lib/schemas";
import * as service from "./comment.service";

const contentSchema = z.object({ content: z.string().trim().min(1, "Comment cannot be empty").max(5000) });
const ids = (req: Request) => ({
  wid: String(req.params.workspaceId),
  tid: String(req.params.taskId),
  cid: String(req.params.commentId),
});

export const commentsRouter = Router({ mergeParams: true });

commentsRouter.get("/", async (req: Request, res: Response) => {
  const q = parse(paginationQuery.extend({ pageSize: paginationQuery.shape.pageSize.default(50) }), req.query);
  const { total, comments } = await service.listComments(ids(req).wid, ids(req).tid, q.page, q.pageSize);
  ok(res, { comments }, 200, pageMeta(q.page, q.pageSize, total));
});

commentsRouter.post("/", async (req: Request, res: Response) => {
  const { content } = parse(contentSchema, req.body);
  ok(res, { comment: await service.createComment(ids(req).wid, ids(req).tid, req.userId!, content) }, 201);
});

commentsRouter.patch("/:commentId", async (req: Request, res: Response) => {
  const { content } = parse(contentSchema, req.body);
  const { wid, tid, cid } = ids(req);
  ok(res, { comment: await service.updateComment(wid, tid, cid, req.userId!, content) });
});

commentsRouter.delete("/:commentId", async (req: Request, res: Response) => {
  const { wid, tid, cid } = ids(req);
  await service.deleteComment(wid, tid, cid, req.userId!, req.membership!.role);
  ok(res, { deleted: true });
});
