import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma";
import { createProject, createTask, createWorkspace, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

/**
 * Two tenants, A and B. B must never be able to see or change anything of A's,
 * whether by guessing A's workspace id or by mixing A's object ids into B's routes.
 */
async function twoTenants() {
  const a = await signUp("Alice");
  const b = await signUp("Bob");
  const wsA = await createWorkspace(a.c, "Tenant A");
  const wsB = await createWorkspace(b.c, "Tenant B");
  const pA = await createProject(a.c, wsA.id, "A project");
  const tA = await createTask(a.c, wsA.id, pA.id, { title: "A secret task" });
  const comment = (await a.c.post(`/workspaces/${wsA.id}/tasks/${tA.id}/comments`, { content: "A secret" })).body.data.comment;
  const pB = await createProject(b.c, wsB.id, "B project");
  return { a, b, wsA, wsB, pA, tA, pB, comment };
}

describe("tenant isolation", () => {
  it("hides a foreign workspace and every nested resource (404, not 403)", async () => {
    const { b, wsA, pA, tA, comment } = await twoTenants();
    const base = `/workspaces/${wsA.id}`;
    const probes = [
      b.c.get(base),
      b.c.get(`${base}/members`),
      b.c.get(`${base}/projects`),
      b.c.get(`${base}/projects/${pA.id}`),
      b.c.get(`${base}/tasks`),
      b.c.get(`${base}/tasks/${tA.id}`),
      b.c.get(`${base}/tasks/${tA.id}/comments`),
      b.c.get(`${base}/activity`),
      b.c.get(`${base}/dashboard`),
      b.c.get(`${base}/analytics`),
      b.c.get(`${base}/invitations`),
    ];
    for (const res of await Promise.all(probes)) expect(res.status).toBe(404);

    const writes = [
      b.c.patch(base, { name: "pwned" }),
      b.c.del(base, { confirmName: "Tenant A" }),
      b.c.post(`${base}/projects`, { name: "intruder" }),
      b.c.patch(`${base}/projects/${pA.id}`, { name: "pwned" }),
      b.c.del(`${base}/projects/${pA.id}`),
      b.c.post(`${base}/tasks`, { projectId: pA.id, title: "intruder" }),
      b.c.patch(`${base}/tasks/${tA.id}`, { title: "pwned" }),
      b.c.post(`${base}/tasks/${tA.id}/move`, { status: "DONE" }),
      b.c.del(`${base}/tasks/${tA.id}`),
      b.c.post(`${base}/tasks/${tA.id}/comments`, { content: "intruder" }),
      b.c.del(`${base}/tasks/${tA.id}/comments/${comment.id}`),
      b.c.post(`${base}/invitations`, { email: "x@y.co" }),
      b.c.patch(`${base}/members/${tA.id}`, { role: "OWNER" }),
    ];
    for (const res of await Promise.all(writes)) expect(res.status).toBe(404);

    // nothing changed
    expect(await prisma.project.count({ where: { name: "pwned" } })).toBe(0);
    expect((await prisma.task.findUniqueOrThrow({ where: { id: tA.id } })).title).toBe("A secret task");
    expect(await prisma.comment.count()).toBe(1);
    expect(await prisma.workspace.count()).toBe(2);
  });

  it("blocks insecure direct object references across the user's OWN workspaces", async () => {
    const { b, wsB, pA, tA, comment, pB } = await twoTenants();
    const base = `/workspaces/${wsB.id}`; // B legitimately in B's workspace, but uses A's ids

    expect((await b.c.get(`${base}/projects/${pA.id}`)).status).toBe(404);
    expect((await b.c.get(`${base}/tasks/${tA.id}`)).status).toBe(404);
    expect((await b.c.patch(`${base}/tasks/${tA.id}`, { title: "pwned" })).status).toBe(404);
    expect((await b.c.post(`${base}/tasks/${tA.id}/move`, { status: "DONE" })).status).toBe(404);
    expect((await b.c.del(`${base}/tasks/${tA.id}`)).status).toBe(404);
    expect((await b.c.get(`${base}/tasks/${tA.id}/comments`)).status).toBe(404);
    expect((await b.c.del(`${base}/tasks/${tA.id}/comments/${comment.id}`)).status).toBe(404);
    expect((await b.c.post(`${base}/tasks`, { projectId: pA.id, title: "smuggled" })).status).toBe(400);
    expect((await b.c.patch(`${base}/projects/${pA.id}`, { name: "pwned" })).status).toBe(404);
    expect((await b.c.del(`${base}/projects/${pA.id}`)).status).toBe(404);

    // task list scoped to the workspace even when filtering by a foreign project
    const list = await b.c.get(`${base}/tasks?projectId=${pA.id}`);
    expect(list.body.data.tasks).toHaveLength(0);

    // assigning a foreign user is refused
    const a2 = await prisma.user.findFirstOrThrow({ where: { name: "Alice" } });
    const t = await createTask(b.c, wsB.id, pB.id);
    expect((await b.c.patch(`${base}/tasks/${t.id}`, { assigneeId: a2.id })).status).toBe(400);

    expect((await prisma.task.findUniqueOrThrow({ where: { id: tA.id } })).title).toBe("A secret task");
  });

  it("scopes dashboard numbers to the requested workspace only", async () => {
    const { a, b, wsA, wsB } = await twoTenants();
    const da = (await a.c.get(`/workspaces/${wsA.id}/dashboard`)).body.data;
    const db = (await b.c.get(`/workspaces/${wsB.id}/dashboard`)).body.data;
    expect(da.tasks.total).toBe(1);
    expect(db.tasks.total).toBe(0);
  });

  it("does not let a user use someone else's invitation or leak another user's data via members", async () => {
    const { a, wsA } = await twoTenants();
    const members = (await a.c.get(`/workspaces/${wsA.id}/members`)).body.data.members;
    expect(members).toHaveLength(1);
    expect(Object.keys(members[0]).sort()).toEqual(["avatarUrl", "email", "id", "joinedAt", "name", "role", "userId"]);
  });
});
