import type { WorkspaceRole } from "@prisma/client";
import { forbidden } from "./errors";

const RANK: Record<WorkspaceRole, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };

export const hasRole = (role: WorkspaceRole, min: WorkspaceRole) => RANK[role] >= RANK[min];

/** Minimum role required for workspace-level actions. */
export const ACTION_MIN_ROLE = {
  "workspace:update": "ADMIN",
  "workspace:delete": "OWNER",
  "member:invite": "ADMIN",
  "member:remove": "ADMIN",
  "member:changeRole": "OWNER",
  "project:create": "MEMBER",
  "project:update": "MEMBER",
  "project:delete": "ADMIN",
  "task:create": "MEMBER",
  "task:update": "MEMBER",
} as const satisfies Record<string, WorkspaceRole>;

export type Action = keyof typeof ACTION_MIN_ROLE;

export const can = (role: WorkspaceRole, action: Action) => hasRole(role, ACTION_MIN_ROLE[action]);

export function assertCan(role: WorkspaceRole, action: Action) {
  if (!can(role, action)) throw forbidden();
}

/** Creator-or-admin rule used for deleting tasks and comments. */
export const canDeleteOwned = (role: WorkspaceRole, ownerId: string | null, userId: string) =>
  hasRole(role, "ADMIN") || ownerId === userId;

/** Admins may only remove plain members; owners may remove anyone. Anyone may remove themselves. */
export function canRemoveMember(actor: WorkspaceRole, target: WorkspaceRole, self: boolean) {
  if (self) return true;
  if (actor === "OWNER") return true;
  return actor === "ADMIN" && target === "MEMBER";
}

/** Roles an actor may grant through an invitation. */
export function canInviteAs(actor: WorkspaceRole, role: WorkspaceRole) {
  if (role === "OWNER") return false;
  if (actor === "OWNER") return true;
  return actor === "ADMIN" && role === "MEMBER";
}
