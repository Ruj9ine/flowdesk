import type { Request, Response } from "express";
import { ok, pageMeta } from "../../lib/http";
import { parse } from "../../lib/errors";
import { assertCan } from "../../lib/permissions";
import * as service from "./task.service";
import { createTaskSchema, listTasksQuery, moveTaskSchema, updateTaskSchema } from "./task.schemas";

const wid = (req: Request) => String(req.params.workspaceId);
const tid = (req: Request) => String(req.params.taskId);

export async function list(req: Request, res: Response) {
  const q = parse(listTasksQuery, req.query);
  const { total, tasks } = await service.listTasks(wid(req), req.userId!, q);
  ok(res, { tasks }, 200, pageMeta(q.page, q.pageSize, total));
}

export async function get(req: Request, res: Response) {
  ok(res, { task: await service.getTask(wid(req), tid(req)) });
}

export async function create(req: Request, res: Response) {
  assertCan(req.membership!.role, "task:create");
  ok(res, { task: await service.createTask(wid(req), req.userId!, parse(createTaskSchema, req.body)) }, 201);
}

export async function update(req: Request, res: Response) {
  assertCan(req.membership!.role, "task:update");
  ok(res, { task: await service.updateTask(wid(req), tid(req), req.userId!, parse(updateTaskSchema, req.body)) });
}

export async function move(req: Request, res: Response) {
  assertCan(req.membership!.role, "task:update");
  ok(res, { task: await service.moveTask(wid(req), tid(req), req.userId!, parse(moveTaskSchema, req.body)) });
}

export async function remove(req: Request, res: Response) {
  await service.deleteTask(wid(req), tid(req), req.userId!, req.membership!.role);
  ok(res, { deleted: true });
}
