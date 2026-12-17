import type { ActivityItem, ProjectStatus, Role, TaskPriority, TaskStatus } from "./types";

export const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: "To do", IN_PROGRESS: "In progress", IN_REVIEW: "In review", DONE: "Done",
};
export const PRIORITY_LABEL: Record<TaskPriority, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" };
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  ACTIVE: "Active", ON_HOLD: "On hold", COMPLETED: "Completed", ARCHIVED: "Archived",
};
export const ROLE_LABEL: Record<Role, string> = { OWNER: "Owner", ADMIN: "Admin", MEMBER: "Member" };

const dateFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const dateYearFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

export function formatDate(iso: string | null | undefined, withYear = false) {
  if (!iso) return "";
  return (withYear || new Date(iso).getFullYear() !== new Date().getFullYear() ? dateYearFmt : dateFmt).format(new Date(iso));
}

/** yyyy-mm-dd for <input type=date>, in local time. */
export function toDateInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Date-only value -> end of that local day as ISO. */
export const fromDateInput = (v: string) => (v ? new Date(`${v}T23:59:59`).toISOString() : null);

export function isOverdue(due: string | null, status: TaskStatus) {
  return !!due && status !== "DONE" && new Date(due).getTime() < Date.now();
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const units: [number, string][] = [[60, "m"], [3600, "h"], [86400, "d"]];
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  void units;
  return formatDate(iso, true);
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";

/** Human sentence for an activity record. */
export function describeActivity(a: ActivityItem): string {
  const m = (a.metadata ?? {}) as Record<string, string | undefined>;
  const t = m.title ? `“${m.title}”` : "a task";
  const p = m.name ? `“${m.name}”` : "a project";
  switch (a.action) {
    case "workspace.created": return `created the workspace ${m.name ? `“${m.name}”` : ""}`.trim();
    case "workspace.updated": return "updated the workspace";
    case "project.created": return `created project ${p}`;
    case "project.updated": return `updated project ${p}`;
    case "project.status_changed": return `moved project ${p} to ${PROJECT_STATUS_LABEL[m.to as ProjectStatus] ?? m.to}`;
    case "project.deleted": return `deleted project ${p}`;
    case "task.created": return `created task ${t}`;
    case "task.updated": return `edited task ${t}`;
    case "task.assigned": return `assigned task ${t}`;
    case "task.unassigned": return `unassigned task ${t}`;
    case "task.status_changed": return `moved ${t} to ${STATUS_LABEL[m.to as TaskStatus] ?? m.to}`;
    case "task.deleted": return `deleted task ${t}`;
    case "comment.created": return `commented on ${t}`;
    case "member.invited": return `invited ${m.email ?? "someone"}`;
    case "member.joined": return "joined the workspace";
    case "member.left": return "left the workspace";
    case "member.removed": return "removed a member";
    case "member.role_changed": return `changed a member’s role to ${ROLE_LABEL[m.to as Role] ?? m.to}`;
    default: return a.action.replace(/[._]/g, " ");
  }
}
