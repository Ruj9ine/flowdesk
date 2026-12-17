import type { Request, Response } from "express";
import { ok } from "../../lib/http";
import { parse } from "../../lib/errors";
import { assertCan } from "../../lib/permissions";
import * as service from "./workspace.service";
import {
  createWorkspaceSchema,
  deleteWorkspaceSchema,
  updateWorkspaceSchema,
} from "./workspace.schemas";

const wid = (req: Request) => String(req.params.workspaceId);

export async function create(req: Request, res: Response) {
  ok(res, { workspace: await service.createWorkspace(req.userId!, parse(createWorkspaceSchema, req.body)) }, 201);
}

export async function list(req: Request, res: Response) {
  ok(res, { workspaces: await service.listWorkspaces(req.userId!) });
}

export async function get(req: Request, res: Response) {
  ok(res, { workspace: await service.getWorkspace(wid(req), req.membership!.role) });
}

export async function update(req: Request, res: Response) {
  assertCan(req.membership!.role, "workspace:update");
  const data = parse(updateWorkspaceSchema, req.body);
  ok(res, { workspace: await service.updateWorkspace(wid(req), req.userId!, data) });
}

export async function remove(req: Request, res: Response) {
  assertCan(req.membership!.role, "workspace:delete");
  const { confirmName } = parse(deleteWorkspaceSchema, req.body);
  await service.deleteWorkspace(wid(req), confirmName);
  ok(res, { deleted: true });
}
