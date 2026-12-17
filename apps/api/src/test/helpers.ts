import { createServer } from "node:http";
import request from "supertest";
import { prisma } from "../lib/prisma";
import app from "../app";

/** One shared listener instead of a new server per request. */
export const server = createServer(app).listen(0);

const HDR = { "X-Requested-With": "flowdesk" };
let counter = 0;

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE "Activity","Comment","Task","Project","Invitation","Membership","Session","Workspace","User" CASCADE`
  );
}

/** A cookie-carrying API client for one user. */
export function client() {
  const agent = request.agent(server);
  const url = (u: string) => `/api/v1${u}`;
  return {
    agent,
    get: (u: string) => agent.get(url(u)),
    post: (u: string, body?: object) => agent.post(url(u)).set(HDR).send(body),
    patch: (u: string, body?: object) => agent.patch(url(u)).set(HDR).send(body),
    del: (u: string, body?: object) => agent.delete(url(u)).set(HDR).send(body),
  };
}
export type Client = ReturnType<typeof client>;

export const PASSWORD = "Passw0rd!x";

export async function signUp(name = "User") {
  const c = client();
  const email = `${name.toLowerCase().replace(/\W/g, "")}${++counter}@example.com`;
  const res = await c.post("/auth/register", { name, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { c, email, user: res.body.data.user as { id: string; name: string; email: string } };
}

export async function createWorkspace(c: Client, name = "Acme") {
  const res = await c.post("/workspaces", { name });
  return res.body.data.workspace as { id: string; name: string };
}

/** Invite `invitee` to the workspace and have them accept. */
export async function addMember(owner: Client, workspaceId: string, invitee: { c: Client; email: string }, role: "ADMIN" | "MEMBER" = "MEMBER") {
  const inv = await owner.post(`/workspaces/${workspaceId}/invitations`, { email: invitee.email, role });
  if (inv.status !== 201) throw new Error(`invite failed ${inv.status} ${JSON.stringify(inv.body)}`);
  const acc = await invitee.c.post("/invitations/accept", { token: inv.body.data.invitation.token });
  if (acc.status !== 200) throw new Error(`accept failed ${acc.status} ${JSON.stringify(acc.body)}`);
}

export async function createProject(c: Client, workspaceId: string, name = "Website") {
  const res = await c.post(`/workspaces/${workspaceId}/projects`, { name });
  return res.body.data.project as { id: string; name: string };
}

export async function createTask(c: Client, workspaceId: string, projectId: string, extra: object = {}) {
  const res = await c.post(`/workspaces/${workspaceId}/tasks`, { projectId, title: "A task", ...extra });
  if (res.status !== 201) throw new Error(`task failed ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.task as { id: string; status: string; position: number; assigneeId: string | null };
}
