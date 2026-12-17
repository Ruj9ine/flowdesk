/* Demo data for local development / portfolio screenshots:  npm run db:seed
 * Creates demo@flowdesk.dev / Demo1234 with a realistic workspace. Safe to re-run. */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

const day = (n: number) => new Date(Date.now() + n * 86_400_000);

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: "demo@flowdesk.dev" } });
  if (existing) return console.log("Demo data already present.");

  const hash = await bcrypt.hash("Demo1234", 12);
  const [demo, sam, priya] = await Promise.all(
    [["Demo User", "demo@flowdesk.dev"], ["Sam Rivera", "sam@flowdesk.dev"], ["Priya Nair", "priya@flowdesk.dev"]].map(
      ([name, email]) => prisma.user.create({ data: { name, email, passwordHash: hash } })
    )
  );

  const ws = await prisma.workspace.create({
    data: {
      name: "Northwind Studio", slug: "northwind-studio", description: "Product design & engineering team", createdById: demo.id,
      memberships: { create: [{ userId: demo.id, role: "OWNER" }, { userId: sam.id, role: "ADMIN" }, { userId: priya.id, role: "MEMBER" }] },
    },
  });

  const mk = (name: string, description: string, status: "ACTIVE" | "COMPLETED", dueDate: Date) =>
    prisma.project.create({ data: { name, description, status, dueDate, workspaceId: ws.id, createdById: demo.id } });
  const web = await mk("Website relaunch", "New marketing site and CMS migration.", "ACTIVE", day(30));
  const mobile = await mk("Mobile app v2", "Redesigned onboarding and offline mode.", "ACTIVE", day(60));
  const brand = await mk("Brand refresh", "Logo, palette and guidelines.", "COMPLETED", day(-10));

  type S = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
  type P = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  const tasks: [string, string, S, P, string | null, number | null][] = [
    [web.id, "Audit existing content", "DONE", "MEDIUM", sam.id, -5],
    [web.id, "Design homepage hero", "IN_REVIEW", "HIGH", priya.id, 2],
    [web.id, "Build pricing page", "IN_PROGRESS", "HIGH", demo.id, 5],
    [web.id, "Set up redirects", "TODO", "URGENT", sam.id, -1],
    [web.id, "Write launch announcement", "TODO", "LOW", null, 20],
    [mobile.id, "Prototype onboarding flow", "IN_PROGRESS", "HIGH", priya.id, 7],
    [mobile.id, "Offline sync spike", "TODO", "MEDIUM", demo.id, 14],
    [mobile.id, "Crash analytics integration", "TODO", "MEDIUM", sam.id, null],
    [brand.id, "Final logo delivery", "DONE", "HIGH", priya.id, -12],
    [brand.id, "Brand guidelines PDF", "DONE", "MEDIUM", demo.id, -11],
  ].map(([p, t, s, pr, a, d]) => [p, t, s, pr, a, d] as never);

  let pos = 0;
  for (const [projectId, title, status, priority, assigneeId, due] of tasks as unknown as [string, string, S, P, string | null, number | null][]) {
    await prisma.task.create({
      data: {
        title, status, priority, assigneeId, projectId, workspaceId: ws.id, createdById: demo.id,
        position: (pos += 1000), dueDate: due === null ? null : day(due), completedAt: status === "DONE" ? new Date() : null,
      },
    });
  }
  const first = await prisma.task.findFirstOrThrow({ where: { title: "Build pricing page" } });
  await prisma.comment.create({ data: { taskId: first.id, authorId: sam.id, content: "Pricing tiers are final — see the Notion doc." } });
  await prisma.activity.createMany({
    data: [
      { workspaceId: ws.id, actorId: demo.id, action: "workspace.created", entityType: "workspace", entityId: ws.id, metadata: { name: ws.name } },
      { workspaceId: ws.id, actorId: demo.id, action: "project.created", entityType: "project", entityId: web.id, metadata: { name: web.name } },
      { workspaceId: ws.id, actorId: sam.id, action: "comment.created", entityType: "comment", entityId: first.id, metadata: { title: first.title } },
    ],
  });
  console.log("Seeded. Sign in with demo@flowdesk.dev / Demo1234");
}

main().finally(() => prisma.$disconnect());
