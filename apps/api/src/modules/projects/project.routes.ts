import { Router } from "express";
import * as c from "./project.controller";

export const projectsRouter = Router({ mergeParams: true });
projectsRouter.get("/", c.list);
projectsRouter.post("/", c.create);
projectsRouter.get("/:projectId", c.get);
projectsRouter.patch("/:projectId", c.update);
projectsRouter.delete("/:projectId", c.remove);
