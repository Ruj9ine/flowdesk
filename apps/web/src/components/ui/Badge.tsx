import { ArrowDown, ArrowUp, ChevronsUp, Minus } from "lucide-react";
import { cn } from "../../lib/cn";
import { PRIORITY_LABEL, PROJECT_STATUS_LABEL, ROLE_LABEL, STATUS_LABEL } from "../../lib/format";
import type { ProjectStatus, Role, TaskPriority, TaskStatus } from "../../lib/types";

const base = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold";

export const STATUS_STYLE: Record<TaskStatus, { dot: string; chip: string; rail: string }> = {
  TODO: { dot: "bg-slate-400", chip: "bg-slate-100 text-slate-700", rail: "bg-slate-400" },
  IN_PROGRESS: { dot: "bg-blue-500", chip: "bg-blue-50 text-blue-700", rail: "bg-blue-500" },
  IN_REVIEW: { dot: "bg-amber-500", chip: "bg-amber-50 text-amber-800", rail: "bg-amber-500" },
  DONE: { dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700", rail: "bg-emerald-500" },
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span className={cn(base, s.chip)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

const PRIORITY_STYLE: Record<TaskPriority, { chip: string; icon: typeof Minus }> = {
  LOW: { chip: "bg-slate-100 text-slate-600", icon: ArrowDown },
  MEDIUM: { chip: "bg-sky-50 text-sky-700", icon: Minus },
  HIGH: { chip: "bg-orange-50 text-orange-700", icon: ArrowUp },
  URGENT: { chip: "bg-rose-50 text-rose-700", icon: ChevronsUp },
};

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const { chip, icon: Icon } = PRIORITY_STYLE[priority];
  return (
    <span className={cn(base, chip)}>
      <Icon className="size-3" aria-hidden />
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

const PROJECT_STYLE: Record<ProjectStatus, string> = {
  ACTIVE: "bg-brand-50 text-brand-700",
  ON_HOLD: "bg-amber-50 text-amber-800",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  ARCHIVED: "bg-slate-100 text-slate-600",
};
export const ProjectStatusBadge = ({ status }: { status: ProjectStatus }) => (
  <span className={cn(base, PROJECT_STYLE[status])}>{PROJECT_STATUS_LABEL[status]}</span>
);

const ROLE_STYLE: Record<Role, string> = {
  OWNER: "bg-ink-900 text-white",
  ADMIN: "bg-brand-50 text-brand-700",
  MEMBER: "bg-slate-100 text-slate-700",
};
export const RoleBadge = ({ role }: { role: Role }) => <span className={cn(base, ROLE_STYLE[role])}>{ROLE_LABEL[role]}</span>;
