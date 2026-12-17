import { Router } from "express";
import * as c from "./task.controller";
import { commentsRouter } from "../comments/comment.routes";

export const tasksRouter = Router({ mergeParams: true });
tasksRouter.get("/", c.list);
tasksRouter.post("/", c.create);
tasksRouter.get("/:taskId", c.get);
tasksRouter.patch("/:taskId", c.update);
tasksRouter.post("/:taskId/move", c.move);
tasksRouter.delete("/:taskId", c.remove);
tasksRouter.use("/:taskId/comments", commentsRouter);
