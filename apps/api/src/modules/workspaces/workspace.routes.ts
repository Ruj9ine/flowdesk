import { Router } from "express";
import { requireMembership } from "../../middleware/membership.middleware";
import * as c from "./workspace.controller";
import { membersRouter } from "../members/member.routes";
import { projectsRouter } from "../projects/project.routes";
import { tasksRouter } from "../tasks/task.routes";
import { activityRouter } from "../activity/activity.routes";
import { dashboardRouter } from "../dashboard/dashboard.routes";

export const workspacesRouter = Router();

workspacesRouter.get("/", c.list);
workspacesRouter.post("/", c.create);

const scoped = Router({ mergeParams: true });
scoped.get("/", c.get);
scoped.patch("/", c.update);
scoped.delete("/", c.remove);
scoped.use("/", membersRouter);
scoped.use("/projects", projectsRouter);
scoped.use("/tasks", tasksRouter);
scoped.use("/activity", activityRouter);
scoped.use("/", dashboardRouter);

workspacesRouter.use("/:workspaceId", requireMembership, scoped);
