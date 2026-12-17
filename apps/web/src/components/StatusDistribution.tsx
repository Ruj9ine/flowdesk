import { STATUS_LABEL } from "../lib/format";
import { TASK_STATUSES, type TaskStatus } from "../lib/types";
import { STATUS_STYLE } from "./ui/Badge";

/** Stacked bar + legend. Every number is a real count from the API. */
export function StatusDistribution({ counts }: { counts: Record<TaskStatus, number> }) {
  const total = TASK_STATUSES.reduce((a, s) => a + counts[s], 0);
  if (total === 0) return <p className="text-sm text-muted">No tasks yet.</p>;
  return (
    <div>
      <div role="img" aria-label={`Task status distribution: ${TASK_STATUSES.map((s) => `${counts[s]} ${STATUS_LABEL[s]}`).join(", ")}`} className="flex h-3 overflow-hidden rounded-full bg-slate-100">
        {TASK_STATUSES.map((s) => counts[s] > 0 && <div key={s} className={STATUS_STYLE[s].rail} style={{ width: `${(counts[s] / total) * 100}%` }} />)}
      </div>
      <ul className="mt-4 space-y-2.5 text-sm">
        {TASK_STATUSES.map((s) => (
          <li key={s} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${STATUS_STYLE[s].dot}`} aria-hidden />{STATUS_LABEL[s]}</span>
            <span className="font-semibold tabular-nums">{counts[s]} <span className="font-normal text-muted">({Math.round((counts[s] / total) * 100)}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
