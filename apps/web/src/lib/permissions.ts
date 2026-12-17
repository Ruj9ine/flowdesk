import type { Role } from "./types";

/** UX-only mirror of the API rules (apps/api/src/lib/permissions.ts). The server is the source of truth. */
const RANK: Record<Role, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };
export const hasRole = (role: Role | undefined, min: Role) => !!role && RANK[role] >= RANK[min];

export const perms = (role: Role | undefined) => ({
  canEditWorkspace: hasRole(role, "ADMIN"),
  canDeleteWorkspace: hasRole(role, "OWNER"),
  canInvite: hasRole(role, "ADMIN"),
  canChangeRoles: hasRole(role, "OWNER"),
  canDeleteProject: hasRole(role, "ADMIN"),
  isAdmin: hasRole(role, "ADMIN"),
});

export function canRemoveMember(actor: Role | undefined, target: Role, self: boolean) {
  if (!actor) return false;
  if (self) return true;
  if (actor === "OWNER") return true;
  return actor === "ADMIN" && target === "MEMBER";
}
