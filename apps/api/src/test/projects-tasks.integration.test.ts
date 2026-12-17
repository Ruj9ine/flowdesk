import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma";
import { addMember, createProject, createTask, createWorkspace, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

async function setup() {
  const owner = await signUp("Owner");
  const member = await signUp("Member");
  const ws = await createWorkspace(owner.c);
  await addMember(owner.c, ws.id, member);
  const base = `/workspaces/${ws.id}`;
  return { owner, member, ws, base };
}

describe("projects", () => {
  it("supports full CRUD with status management and progress", async () => {
    const { owner, ws, base } = await setup();
    const created = await owner.c.post(`${base}/projects`, {
      name: "Website", description: "Relaunch", dueDate: "2030-05-01", status: "ACTIVE",
    });
    expect(created.status).toBe(201);
    const id = created.body.data.project.id;
    expect(created.body.data.project.progress).toBe(0);

    await createTask(owner.c, ws.id, id, { status: "DONE" });
    await createTask(owner.c, ws.id, id);
    const got = await owner.c.get(`${base}/projects/${id}`);
    expect(got.body.data.project).toMatchObject({ taskCount: 2, doneCount: 1, progress: 50 });

    const upd = await owner.c.patch(`${base}/projects/${id}`, { name: "Website v2", status: "COMPLETED" });
    expect(upd.body.data.project).toMatchObject({ name: "Website v2", status: "COMPLETED" });

    const list = await owner.c.get(`${base}/projects?status=COMPLETED&q=v2`);
    expect(list.body.data.projects).toHaveLength(1);
    expect(list.body.meta).toMatchObject({ page: 1, total: 1 });
    expect((await owner.c.get(`${base}/projects?status=ACTIVE`)).body.data.projects).toHaveLength(0);

    expect((await owner.c.del(`${base}/projects/${id}`)).status).toBe(200);
    expect((await owner.c.get(`${base}/projects/${id}`)).status).toBe(404);
    expect(await prisma.task.count()).toBe(0);
  });

  it("lets members create/edit but only admins+ delete", async () => {
    const { owner, member, base } = await setup();
    const p = await member.c.post(`${base}/projects`, { name: "Member project" });
    expect(p.status).toBe(201);
    const id = p.body.data.project.id;
    expect((await member.c.patch(`${base}/projects/${id}`, { description: "edited" })).status).toBe(200);
    expect((await member.c.del(`${base}/projects/${id}`)).status).toBe(403);
    expect((await owner.c.del(`${base}/projects/${id}`)).status).toBe(200);
  });

  it("validates input and paginates", async () => {
    const { owner, ws, base } = await setup();
    expect((await owner.c.post(`${base}/projects`, { name: "x" })).status).toBe(422);
    expect((await owner.c.post(`${base}/projects`, { name: "Valid", status: "NOPE" })).status).toBe(422);
    for (let i = 0; i < 5; i++) await createProject(owner.c, ws.id, `Project ${i}`);
    const page2 = await owner.c.get(`${base}/projects?pageSize=2&page=2&sort=name&order=asc`);
    expect(page2.body.data.projects.map((p: { name: string }) => p.name)).toEqual(["Project 2", "Project 3"]);
    expect(page2.body.meta).toMatchObject({ total: 5, totalPages: 3, page: 2 });
  });
});

describe("tasks", () => {
  it("supports create, edit, assign, status changes and delete with activity", async () => {
    const { owner, member, ws, base } = await setup();
    const p = await createProject(owner.c, ws.id);

    const created = await owner.c.post(`${base}/tasks`, {
      projectId: p.id, title: "Write copy", description: "Landing", priority: "HIGH", dueDate: "2030-01-15",
    });
    expect(created.status).toBe(201);
    const t = created.body.data.task;
    expect(t).toMatchObject({ status: "TODO", priority: "HIGH", assignee: null });

    const assigned = await owner.c.patch(`${base}/tasks/${t.id}`, { assigneeId: member.user.id });
    expect(assigned.body.data.task.assignee.id).toBe(member.user.id);

    const inProg = await member.c.patch(`${base}/tasks/${t.id}`, { status: "IN_PROGRESS" });
    expect(inProg.body.data.task.completedAt).toBeNull();
    const done = await member.c.patch(`${base}/tasks/${t.id}`, { status: "DONE" });
    expect(done.body.data.task.completedAt).not.toBeNull();
    const reopened = await member.c.patch(`${base}/tasks/${t.id}`, { status: "TODO" });
    expect(reopened.body.data.task.completedAt).toBeNull();

    const edit = await owner.c.patch(`${base}/tasks/${t.id}`, { title: "Write better copy", priority: "URGENT", dueDate: null });
    expect(edit.body.data.task).toMatchObject({ title: "Write better copy", priority: "URGENT", dueDate: null });

    const actions = (await owner.c.get(`${base}/activity`)).body.data.activity.map((a: { action: string }) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["task.created", "task.assigned", "task.status_changed", "task.updated", "project.created"]));

    expect((await owner.c.del(`${base}/tasks/${t.id}`)).status).toBe(200);
    expect((await owner.c.get(`${base}/tasks/${t.id}`)).status).toBe(404);
  });

  it("rejects assignees outside the workspace and projects outside the workspace", async () => {
    const { owner, ws, base } = await setup();
    const outsider = await signUp("Outsider");
    const p = await createProject(owner.c, ws.id);
    const bad = await owner.c.post(`${base}/tasks`, { projectId: p.id, title: "x", assigneeId: outsider.user.id });
    expect(bad.status).toBe(400);
    expect((await owner.c.post(`${base}/tasks`, { projectId: "nope", title: "x" })).status).toBe(400);
    expect((await owner.c.post(`${base}/tasks`, { projectId: p.id, title: "" })).status).toBe(422);
  });

  it("limits task deletion to the creator or admins", async () => {
    const { owner, member, ws, base } = await setup();
    const other = await signUp("Other");
    await addMember(owner.c, ws.id, other);
    const p = await createProject(owner.c, ws.id);
    const mine = await createTask(member.c, ws.id, p.id);
    expect((await other.c.del(`${base}/tasks/${mine.id}`)).status).toBe(403);
    expect((await member.c.del(`${base}/tasks/${mine.id}`)).status).toBe(200);
    const t2 = await createTask(member.c, ws.id, p.id);
    expect((await owner.c.del(`${base}/tasks/${t2.id}`)).status).toBe(200);
  });

  it("filters, searches, sorts and paginates", async () => {
    const { owner, member, ws, base } = await setup();
    const p1 = await createProject(owner.c, ws.id, "P1");
    const p2 = await createProject(owner.c, ws.id, "P2");
    const past = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const soon = new Date(Date.now() + 3 * 86_400_000).toISOString();
    await createTask(owner.c, ws.id, p1.id, { title: "Alpha login bug", priority: "URGENT", dueDate: past, assigneeId: member.user.id });
    await createTask(owner.c, ws.id, p1.id, { title: "Beta design", priority: "LOW", dueDate: soon });
    await createTask(owner.c, ws.id, p2.id, { title: "Gamma docs", priority: "MEDIUM", status: "DONE", dueDate: past });
    await createTask(owner.c, ws.id, p2.id, { title: "Delta", description: "contains login word", status: "IN_PROGRESS" });
    const titles = async (qs: string) =>
      (await member.c.get(`${base}/tasks?${qs}`)).body.data.tasks.map((t: { title: string }) => t.title);

    expect(await titles(`projectId=${p2.id}&sort=title&order=asc`)).toEqual(["Delta", "Gamma docs"]);
    expect(await titles("q=LOGIN&sort=title&order=asc")).toEqual(["Alpha login bug", "Delta"]);
    expect(await titles("status=DONE,IN_PROGRESS&sort=title&order=asc")).toEqual(["Delta", "Gamma docs"]);
    expect(await titles("priority=URGENT,LOW&sort=title&order=asc")).toEqual(["Alpha login bug", "Beta design"]);
    expect(await titles("assigneeId=me")).toEqual(["Alpha login bug"]);
    expect(await titles("assigneeId=unassigned&sort=title&order=asc")).toEqual(["Beta design", "Delta", "Gamma docs"]);
    expect(await titles("overdue=true")).toEqual(["Alpha login bug"]); // DONE tasks are never overdue
    expect((await titles("sort=priority&order=desc"))[0]).toBe("Alpha login bug");

    const page = await member.c.get(`${base}/tasks?pageSize=3&page=2&sort=title&order=asc`);
    expect(page.body.data.tasks).toHaveLength(1);
    expect(page.body.meta).toMatchObject({ total: 4, totalPages: 2 });
    expect((await member.c.get(`${base}/tasks?status=BOGUS`)).status).toBe(422);
  });
});

describe("kanban moves", () => {
  it("moves between columns, orders within a column and persists to the database", async () => {
    const { owner, ws, base } = await setup();
    const p = await createProject(owner.c, ws.id);
    const a = await createTask(owner.c, ws.id, p.id, { title: "A" });
    const b = await createTask(owner.c, ws.id, p.id, { title: "B" });
    const c = await createTask(owner.c, ws.id, p.id, { title: "C" });

    const order = async (status: string) =>
      (await owner.c.get(`${base}/tasks?projectId=${p.id}&status=${status}&sort=position&order=asc`)).body.data.tasks.map((t: { title: string }) => t.title);

    expect(await order("TODO")).toEqual(["A", "B", "C"]);

    // C to the top of the TODO column
    await owner.c.post(`${base}/tasks/${c.id}/move`, { status: "TODO", beforeTaskId: a.id });
    expect(await order("TODO")).toEqual(["C", "A", "B"]);

    // A to IN_PROGRESS (empty column), then B before A there
    const moved = await owner.c.post(`${base}/tasks/${a.id}/move`, { status: "IN_PROGRESS" });
    expect(moved.status).toBe(200);
    await owner.c.post(`${base}/tasks/${b.id}/move`, { status: "IN_PROGRESS", beforeTaskId: a.id });
    expect(await order("IN_PROGRESS")).toEqual(["B", "A"]);
    expect(await order("TODO")).toEqual(["C"]);

    // DONE sets completedAt, leaving DONE clears it
    const done = await owner.c.post(`${base}/tasks/${a.id}/move`, { status: "DONE" });
    expect(done.body.data.task.completedAt).not.toBeNull();
    const back = await owner.c.post(`${base}/tasks/${a.id}/move`, { status: "IN_REVIEW" });
    expect(back.body.data.task.completedAt).toBeNull();

    // persisted
    const row = await prisma.task.findUniqueOrThrow({ where: { id: a.id } });
    expect(row.status).toBe("IN_REVIEW");

    const acts = (await owner.c.get(`${base}/activity`)).body.data.activity.filter((x: { action: string }) => x.action === "task.status_changed");
    expect(acts.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects a bad beforeTaskId and survives many insertions at the same spot (rebalancing)", async () => {
    const { owner, ws, base } = await setup();
    const p = await createProject(owner.c, ws.id);
    const a = await createTask(owner.c, ws.id, p.id, { title: "anchor" });
    expect((await owner.c.post(`${base}/tasks/${a.id}/move`, { status: "TODO", beforeTaskId: "nope" })).status).toBe(400);

    const items = [];
    for (let i = 0; i < 6; i++) items.push(await createTask(owner.c, ws.id, p.id, { title: `t${i}` }));
    // repeatedly squeeze tasks right before the anchor
    for (const t of items) await owner.c.post(`${base}/tasks/${t.id}/move`, { status: "TODO", beforeTaskId: a.id });
    const res = await owner.c.get(`${base}/tasks?projectId=${p.id}&sort=position&order=asc&pageSize=50`);
    const titles = res.body.data.tasks.map((t: { title: string }) => t.title);
    expect(titles).toEqual(["t0", "t1", "t2", "t3", "t4", "t5", "anchor"]);
  });
});

describe("comments", () => {
  it("creates, lists, edits and deletes with authorship rules", async () => {
    const { owner, member, ws, base } = await setup();
    const p = await createProject(owner.c, ws.id);
    const t = await createTask(owner.c, ws.id, p.id);
    const url = `${base}/tasks/${t.id}/comments`;

    const created = await member.c.post(url, { content: "First!" });
    expect(created.status).toBe(201);
    expect(created.body.data.comment).toMatchObject({ content: "First!", author: { id: member.user.id } });
    expect(created.body.data.comment.createdAt).toBeTruthy();
    expect(JSON.stringify(created.body)).not.toMatch(/passwordHash/);

    await owner.c.post(url, { content: "Second" });
    const list = await owner.c.get(url);
    expect(list.body.data.comments.map((c: { content: string }) => c.content)).toEqual(["First!", "Second"]);
    expect(list.body.meta.total).toBe(2);

    const cid = created.body.data.comment.id;
    expect((await owner.c.patch(`${url}/${cid}`, { content: "nope" })).status).toBe(403);
    expect((await member.c.patch(`${url}/${cid}`, { content: "Edited" })).body.data.comment.content).toBe("Edited");
    expect((await member.c.post(url, { content: "   " })).status).toBe(422);

    const otherId = list.body.data.comments[1].id;
    expect((await member.c.del(`${url}/${otherId}`)).status).toBe(403);
    expect((await owner.c.del(`${url}/${cid}`)).status).toBe(200); // admins can moderate
    expect((await owner.c.get(url)).body.data.comments).toHaveLength(1);

    const acts = (await owner.c.get(`${base}/activity`)).body.data.activity.map((a: { action: string }) => a.action);
    expect(acts).toContain("comment.created");
  });
});

describe("dashboard & analytics (real data)", () => {
  it("is zeroed for an empty workspace", async () => {
    const { owner, base } = await setup();
    const d = (await owner.c.get(`${base}/dashboard`)).body.data;
    expect(d.projects).toMatchObject({ total: 0, active: 0, completed: 0 });
    expect(d.tasks).toMatchObject({ total: 0, overdue: 0, assignedToMe: 0 });
    const a = (await owner.c.get(`${base}/analytics`)).body.data;
    expect(a.completionRate).toBe(0);
    expect(a.throughput).toHaveLength(8);
  });

  it("computes statistics from the database", async () => {
    const { owner, member, ws, base } = await setup();
    const p1 = await createProject(owner.c, ws.id, "Active one");
    const p2 = await createProject(owner.c, ws.id, "Done one");
    await owner.c.patch(`${base}/projects/${p2.id}`, { status: "COMPLETED" });

    const past = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const soon = new Date(Date.now() + 2 * 86_400_000).toISOString();
    await createTask(owner.c, ws.id, p1.id, { title: "overdue", dueDate: past, assigneeId: owner.user.id, priority: "URGENT" });
    await createTask(owner.c, ws.id, p1.id, { title: "upcoming", dueDate: soon, assigneeId: member.user.id });
    await createTask(owner.c, ws.id, p1.id, { title: "wip", status: "IN_PROGRESS", assigneeId: owner.user.id, dueDate: past });
    await createTask(owner.c, ws.id, p1.id, { title: "finished", status: "DONE", assigneeId: member.user.id, dueDate: past });

    const d = (await owner.c.get(`${base}/dashboard`)).body.data;
    expect(d.projects).toMatchObject({ total: 2, active: 1, completed: 1 });
    expect(d.tasks).toMatchObject({ total: 4, completed: 1, assignedToMe: 2, overdue: 2 });
    expect(d.tasks.byStatus).toEqual({ TODO: 2, IN_PROGRESS: 1, IN_REVIEW: 0, DONE: 1 });
    expect(d.upcomingDeadlines.map((t: { title: string }) => t.title)).toEqual(["upcoming"]);
    expect(d.projectProgress).toHaveLength(1);
    expect(d.projectProgress[0]).toMatchObject({ name: "Active one", progress: 25 });
    expect(d.recentActivity.length).toBeGreaterThan(0);

    const mine = (await member.c.get(`${base}/dashboard`)).body.data;
    expect(mine.tasks.assignedToMe).toBe(1); // DONE tasks do not count as open work

    const a = (await owner.c.get(`${base}/analytics`)).body.data;
    expect(a.completionRate).toBe(25);
    expect(a.byPriority).toEqual({ LOW: 0, MEDIUM: 3, HIGH: 0, URGENT: 1 });
    expect(a.overdue).toBe(2);
    const ownerLoad = a.workload.find((w: { user: { id: string } }) => w.user.id === owner.user.id);
    expect(ownerLoad).toMatchObject({ open: 2, done: 0, overdue: 2 });
    const thisWeek = a.throughput.at(-1);
    expect(thisWeek.created).toBe(4);
    expect(thisWeek.completed).toBe(1);
  });
});
