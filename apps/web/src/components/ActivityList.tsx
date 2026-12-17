import { describeActivity, timeAgo } from "../lib/format";
import type { ActivityItem } from "../lib/types";
import { Avatar } from "./ui/Avatar";

export function ActivityList({ items, empty = "No activity yet." }: { items: ActivityItem[]; empty?: string }) {
  if (!items.length) return <p className="px-5 py-6 text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => (
        <li key={a.id} className="flex items-start gap-3 px-5 py-3">
          <Avatar name={a.actor?.name ?? "Deleted user"} size="sm" className="mt-0.5" />
          <div className="min-w-0 flex-1 text-sm"><p><span className="font-semibold">{a.actor?.name ?? "Someone"}</span> {describeActivity(a)}</p><p className="text-xs text-muted">{timeAgo(a.createdAt)}</p></div>
        </li>
      ))}
    </ul>
  );
}
