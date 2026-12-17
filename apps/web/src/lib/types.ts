export type Role = "OWNER" | "ADMIN" | "MEMBER";
export type ProjectStatus = "ACTIVE" | "ON_HOLD" | "COMPLETED" | "ARCHIVED";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export const TASK_STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
export const TASK_PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
export const PROJECT_STATUSES: ProjectStatus[] = ["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"];

export interface User { id: string; name: string; email: string; avatarUrl: string | null; createdAt?: string }
export interface Workspace {
  id: string; name: string; slug: string; description: string | null; role: Role; updatedAt?: string;
  _count?: { memberships: number; projects: number; tasks: number };
}
export interface Member extends User { userId: string; role: Role; joinedAt: string }
export interface Invitation { id: string; email: string; role: Role; expiresAt: string; createdAt?: string; token?: string }
export interface MyInvitation {
  id: string; email: string; role: Role; expiresAt: string;
  workspace: { id: string; name: string }; invitedBy: { name: string };
  matchesCurrentUser?: boolean;
}
export interface Project {
  id: string; name: string; description: string | null; status: ProjectStatus; dueDate: string | null;
  createdAt: string; updatedAt: string; createdBy?: User;
  taskCount: number; doneCount: number; progress: number; taskStatusCounts?: Record<TaskStatus, number>;
}
export interface Task {
  id: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority;
  position: number; dueDate: string | null; completedAt: string | null; projectId: string; workspaceId: string;
  assigneeId: string | null; assignee: User | null; createdBy: User; project: { id: string; name: string };
  createdAt: string; updatedAt: string; _count: { comments: number };
}
export interface Comment { id: string; content: string; createdAt: string; updatedAt: string; author: User }
export interface ActivityItem {
  id: string; action: string; entityType: string; entityId: string; metadata: Record<string, unknown> | null;
  createdAt: string; actor: User | null;
}
export interface PageMeta { page: number; pageSize: number; total: number; totalPages: number }

export interface Dashboard {
  projects: { total: number; active: number; completed: number; onHold: number; archived: number };
  tasks: { total: number; completed: number; assignedToMe: number; overdue: number; byStatus: Record<TaskStatus, number> };
  upcomingDeadlines: { id: string; title: string; dueDate: string; priority: TaskPriority; status: TaskStatus; projectId: string; project: { name: string }; assignee: User | null }[];
  recentActivity: ActivityItem[];
  projectProgress: { id: string; name: string; status: ProjectStatus; dueDate: string | null; taskCount: number; doneCount: number; progress: number }[];
}
export interface Analytics {
  completionRate: number; totalTasks: number; overdue: number;
  byStatus: Record<TaskStatus, number>; byPriority: Record<TaskPriority, number>;
  projectProgress: Dashboard["projectProgress"];
  workload: { user: User; open: number; done: number; overdue: number }[];
  throughput: { weekStart: string; created: number; completed: number }[];
}
