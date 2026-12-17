import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma";
import { addMember, client, createProject, createTask, createWorkspace, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

describe("workspace lifecycle", () => {
  it("creates a workspace with the creator as OWNER and records activity", async () => {
    const { c, user } = await signUp("Owner");
    const res = await c.post("/workspaces", { name: "Acme Inc", description: "Our team" });
    expect(res.status).toBe(201);
    expect(res.body.data.workspace).toMatchObject({ name: "Acme Inc", role: "OWNER" });

    const m = await prisma.membership.findFirstOrThrow({ where: { userId: user.id } });
    expect(m.role).toBe("OWNER");

    const act = await c.get(`/workspaces/${res.body.data.workspace.id}/activity`);
    expect(act.body.data.activity[0].action).toBe("workspace.created");
  });

  it("lists only the workspaces the user belongs to", async () => {
    const a = await signUp("Alice");
    const b = await signUp("Bobby");
    await createWorkspace(a.c, "A-space");
    await createWorkspace(b.c, "B-space");

    const list = await a.c.get("/workspaces");
    expect(list.body.data.workspaces.map((w: { name: string }) => w.name)).toEqual(["A-space"]);
  });

  it("validates workspace input", async () => {
    const { c } = await signUp();
    expect((await c.post("/workspaces", { name: "x" })).status).toBe(422);
  });

  it("requires authentication", async () => {
    const { c } = await signUp();
    const ws = await createWorkspace(c);
    const anon = client();
    expect((await anon.get("/workspaces")).status).toBe(401);
    expect((await anon.get(`/workspaces/${ws.id}`)).status).toBe(401);
  });

  it("restricts updates to ADMIN+ and deletion to OWNER with name confirmation", async () => {
    const owner = await signUp("Owner");
    const admin = await signUp("Admin");
    const member = await signUp("Member");
    const ws = await createWorkspace(owner.c);
    await addMember(owner.c, ws.id, admin, "ADMIN");
    await addMember(owner.c, ws.id, member, "MEMBER");

    expect((await member.c.patch(`/workspaces/${ws.id}`, { name: "Hacked" })).status).toBe(403);
    expect((await admin.c.patch(`/workspaces/${ws.id}`, { name: "Renamed" })).status).toBe(200);

    expect((await admin.c.del(`/workspaces/${ws.id}`, { confirmName: "Renamed" })).status).toBe(403);
    expect((await owner.c.del(`/workspaces/${ws.id}`, { confirmName: "wrong" })).status).toBe(400);
    expect(await prisma.workspace.count()).toBe(1);

    expect((await owner.c.del(`/workspaces/${ws.id}`, { confirmName: "Renamed" })).status).toBe(200);
    expect(await prisma.workspace.count()).toBe(0);
    expect(await prisma.membership.count()).toBe(0);
  });

  it("cascades project, task and comment deletion with the workspace", async () => {
    const { c } = await signUp();
    const ws = await createWorkspace(c, "Gone");
    const p = await createProject(c, ws.id);
    const t = await createTask(c, ws.id, p.id);
    await c.post(`/workspaces/${ws.id}/tasks/${t.id}/comments`, { content: "hi" });
    await c.del(`/workspaces/${ws.id}`, { confirmName: "Gone" });
    expect(await prisma.task.count()).toBe(0);
    expect(await prisma.comment.count()).toBe(0);
  });
});

describe("invitations and membership", () => {
  it("invites by email, lists pending, and lets the invitee accept", async () => {
    const owner = await signUp("Owner");
    const guest = await signUp("Guest");
    const ws = await createWorkspace(owner.c);

    const inv = await owner.c.post(`/workspaces/${ws.id}/invitations`, { email: guest.email, role: "MEMBER" });
    expect(inv.status).toBe(201);
    expect(inv.body.data.invitation.token).toBeTruthy();
    // only a hash is stored
    const stored = await prisma.invitation.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(inv.body.data.invitation.token);

    expect((await owner.c.get(`/workspaces/${ws.id}/invitations`)).body.data.invitations).toHaveLength(1);

    const mine = await guest.c.get("/invitations/mine");
    expect(mine.body.data.invitations[0].workspace.name).toBe("Acme");

    const accepted = await guest.c.post(`/invitations/${mine.body.data.invitations[0].id}/accept`);
    expect(accepted.status).toBe(200);

    const members = await owner.c.get(`/workspaces/${ws.id}/members`);
    expect(members.body.data.members).toHaveLength(2);
    expect(JSON.stringify(members.body)).not.toMatch(/passwordHash/);
    expect((await guest.c.get(`/workspaces/${ws.id}`)).status).toBe(200);

    // single use
    expect((await guest.c.post("/invitations/accept", { token: inv.body.data.invitation.token })).status).toBe(404);
  });

  it("refuses to let a different account use someone else's invitation", async () => {
    const owner = await signUp("Owner");
    const guest = await signUp("Guest");
    const intruder = await signUp("Intruder");
    const ws = await createWorkspace(owner.c);
    const inv = await owner.c.post(`/workspaces/${ws.id}/invitations`, { email: guest.email });
    const res = await intruder.c.post("/invitations/accept", { token: inv.body.data.invitation.token });
    expect(res.status).toBe(403);
    expect((await intruder.c.get(`/workspaces/${ws.id}`)).status).toBe(404);
  });

  it("enforces who can invite and with which role", async () => {
    const owner = await signUp("Owner");
    const admin = await signUp("Admin");
    const member = await signUp("Member");
    const ws = await createWorkspace(owner.c);
    await addMember(owner.c, ws.id, admin, "ADMIN");
    await addMember(owner.c, ws.id, member, "MEMBER");

    expect((await member.c.post(`/workspaces/${ws.id}/invitations`, { email: "x@y.co" })).status).toBe(403);
    expect((await admin.c.post(`/workspaces/${ws.id}/invitations`, { email: "x@y.co", role: "ADMIN" })).status).toBe(403);
    expect((await admin.c.post(`/workspaces/${ws.id}/invitations`, { email: "x@y.co", role: "MEMBER" })).status).toBe(201);
    expect((await owner.c.post(`/workspaces/${ws.id}/invitations`, { email: "z@y.co", role: "OWNER" })).status).toBe(422);
    expect((await owner.c.post(`/workspaces/${ws.id}/invitations`, { email: member.email })).status).toBe(409);
  });

  it("revokes pending invitations and rejects expired ones", async () => {
    const owner = await signUp("Owner");
    const guest = await signUp("Guest");
    const ws = await createWorkspace(owner.c);
    const inv = await owner.c.post(`/workspaces/${ws.id}/invitations`, { email: guest.email });
    expect((await owner.c.del(`/workspaces/${ws.id}/invitations/${inv.body.data.invitation.id}`)).status).toBe(200);
    expect((await guest.c.post("/invitations/accept", { token: inv.body.data.invitation.token })).status).toBe(404);

    const inv2 = await owner.c.post(`/workspaces/${ws.id}/invitations`, { email: guest.email });
    await prisma.invitation.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await guest.c.post("/invitations/accept", { token: inv2.body.data.invitation.token })).status).toBe(404);
  });

  it("changes roles (OWNER only) and protects the last owner", async () => {
    const owner = await signUp("Owner");
    const admin = await signUp("Admin");
    const member = await signUp("Member");
    const ws = await createWorkspace(owner.c);
    await addMember(owner.c, ws.id, admin, "ADMIN");
    await addMember(owner.c, ws.id, member, "MEMBER");

    expect((await admin.c.patch(`/workspaces/${ws.id}/members/${member.user.id}`, { role: "ADMIN" })).status).toBe(403);
    expect((await owner.c.patch(`/workspaces/${ws.id}/members/${member.user.id}`, { role: "ADMIN" })).status).toBe(200);
    expect((await member.c.patch(`/workspaces/${ws.id}/members/${owner.user.id}`, { role: "MEMBER" })).status).toBe(403);
    // sole owner cannot be demoted
    expect((await owner.c.patch(`/workspaces/${ws.id}/members/${owner.user.id}`, { role: "ADMIN" })).status).toBe(400);
    // after promoting a second owner, demotion is fine
    await owner.c.patch(`/workspaces/${ws.id}/members/${admin.user.id}`, { role: "OWNER" });
    expect((await owner.c.patch(`/workspaces/${ws.id}/members/${owner.user.id}`, { role: "ADMIN" })).status).toBe(200);
  });

  it("removes members according to role, unassigning their tasks, and lets members leave", async () => {
    const owner = await signUp("Owner");
    const admin = await signUp("Admin");
    const m1 = await signUp("Mia One");
    const m2 = await signUp("Max Two");
    const ws = await createWorkspace(owner.c);
    await addMember(owner.c, ws.id, admin, "ADMIN");
    await addMember(owner.c, ws.id, m1);
    await addMember(owner.c, ws.id, m2);
    const p = await createProject(owner.c, ws.id);
    const task = await createTask(owner.c, ws.id, p.id, { assigneeId: m1.user.id });

    expect((await m2.c.del(`/workspaces/${ws.id}/members/${m1.user.id}`)).status).toBe(403);
    expect((await admin.c.del(`/workspaces/${ws.id}/members/${owner.user.id}`)).status).toBe(403);
    expect((await owner.c.del(`/workspaces/${ws.id}/members/${owner.user.id}`)).status).toBe(400);

    expect((await admin.c.del(`/workspaces/${ws.id}/members/${m1.user.id}`)).status).toBe(200);
    expect((await prisma.task.findUniqueOrThrow({ where: { id: task.id } })).assigneeId).toBeNull();
    expect((await m1.c.get(`/workspaces/${ws.id}`)).status).toBe(404);

    expect((await m2.c.del(`/workspaces/${ws.id}/members/${m2.user.id}`)).status).toBe(200); // leave
    expect((await m2.c.get(`/workspaces/${ws.id}`)).status).toBe(404);
  });
});
