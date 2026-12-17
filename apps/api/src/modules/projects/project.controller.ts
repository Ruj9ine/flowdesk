import type { Request, Response } from "express";
import { ok, pageMeta } from "../../lib/http";
import { parse } from "../../lib/errors";
import { assertCan } from "../../lib/permissions";
import * as service from "./project.service";
import { createProjectSchema, listProjectsQuery, updateProjectSchema } from "./project.schemas";

const wid = (req: Request) => String(req.params.workspaceId);
const pid = (req: Request) => String(req.params.projectId);

export async function list(req: Request, res: Response) {
  const q = parse(listProjectsQuery, req.query);
  const { total, projects } = await service.listProjects(wid(req), q);
  ok(res, { projects }, 200, pageMeta(q.page, q.pageSize, total));
}

export async function get(req: Request, res: Response) {
  ok(res, { project: await service.getProject(wid(req), pid(req)) });
}

export async function create(req: Request, res: Response) {
  assertCan(req.membership!.role, "project:create");
  const project = await service.createProject(wid(req), req.userId!, parse(createProjectSchema, req.body));
  ok(res, { project }, 201);
}

export async function update(req: Request, res: Response) {
  assertCan(req.membership!.role, "project:update");
  const project = await service.updateProject(wid(req), pid(req), req.userId!, parse(updateProjectSchema, req.body));
  ok(res, { project });
}

export async function remove(req: Request, res: Response) {
  assertCan(req.membership!.role, "project:delete");
  await service.deleteProject(wid(req), pid(req), req.userId!);
  ok(res, { deleted: true });
}
