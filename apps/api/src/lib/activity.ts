import type { Prisma } from "@prisma/client";
import type { Db } from "./prisma";

export interface ActivityInput {
  workspaceId: string;
  actorId: string | null;
  action: string;
  entityType: "workspace" | "member" | "project" | "task" | "comment" | "invitation";
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

export function logActivity(db: Db, input: ActivityInput) {
  return db.activity.create({ data: input });
}
