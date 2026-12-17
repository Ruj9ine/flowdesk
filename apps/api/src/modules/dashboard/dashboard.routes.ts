import { Router, type Request, type Response } from "express";
import { ok } from "../../lib/http";
import * as service from "./dashboard.service";

export const dashboardRouter = Router({ mergeParams: true });

dashboardRouter.get("/dashboard", async (req: Request, res: Response) => {
  ok(res, await service.getDashboard(String(req.params.workspaceId), req.userId!));
});

dashboardRouter.get("/analytics", async (req: Request, res: Response) => {
  ok(res, await service.getAnalytics(String(req.params.workspaceId)));
});
