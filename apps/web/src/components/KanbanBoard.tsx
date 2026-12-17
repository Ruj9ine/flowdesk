import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageSquare, MoreHorizontal, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "../lib/cn";
import { STATUS_LABEL } from "../lib/format";
import { TASK_STATUSES, type Task, type TaskStatus } from "../lib/types";
import { DueDate } from "./TaskTable";
import { Avatar } from "./ui/Avatar";
import { PriorityBadge, STATUS_STYLE } from "./ui/Badge";
import { Menu, MenuItem } from "./ui/Menu";

export type Columns = Record<TaskStatus, Task[]>;

export const groupByStatus = (tasks: Task[]): Columns => {
  const cols: Columns = { TODO: [], IN_PROGRESS: [], IN_REVIEW: [], DONE: [] };
  for (const t of tasks) cols[t.status].push(t);
  return cols;
};

const findContainer = (cols: Columns, id: string): TaskStatus | undefined =>
  (TASK_STATUSES as string[]).includes(id) ? (id as TaskStatus) : TASK_STATUSES.find((s) => cols[s].some((t) => t.id === id));

function CardBody({ task, wid, onMove, overlay }: { task: Task; wid: string; onMove?: (s: TaskStatus) => void; overlay?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-line bg-white p-3 shadow-[0_1px_2px_rgb(15_26_46/0.06)]", overlay && "rotate-1 shadow-pop")}>
      <div className="flex items-start justify-between gap-2">
        <Link to={`/w/${wid}/tasks/${task.id}`} className="text-sm font-semibold leading-snug hover:text-brand-700">{task.title}</Link>
        {onMove && (
          <div onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <Menu align="right" width="w-44" trigger={({ toggle, props }) => <button {...props} onClick={toggle} aria-label={`Actions for ${task.title}`} className="-mr-1 rounded-md p-1 text-muted hover:bg-black/5"><MoreHorizontal className="size-4" /></button>}>
              {(close) => (<>
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Move to</p>
                {TASK_STATUSES.filter((s) => s !== task.status).map((s) => <MenuItem key={s} onClick={() => { close(); onMove(s); }}>{STATUS_LABEL[s]}</MenuItem>)}
              </>)}
            </Menu>
          </div>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2"><PriorityBadge priority={task.priority} /></div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
        <span className="flex items-center gap-3">
          {task.dueDate && <DueDate task={task} />}
          {task._count.comments > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="size-3" aria-hidden />{task._count.comments}</span>}
        </span>
        {task.assignee ? <Avatar name={task.assignee.name} size="sm" /> : <span className="size-6 rounded-full border border-dashed border-ink-300" title="Unassigned" aria-label="Unassigned" />}
      </div>
    </div>
  );
}

function SortableCard({ task, wid, onMove }: { task: Task; wid: string; onMove: (s: TaskStatus) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, data: { status: task.status } });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("touch-manipulation", isDragging && "opacity-40")} data-testid={`task-card-${task.id}`} {...attributes} role="group" aria-label={task.title} {...listeners}>
      <CardBody task={task} wid={wid} onMove={onMove} />
    </li>
  );
}

function Column({ status, tasks, wid, onAdd, onMove }: { status: TaskStatus; tasks: Task[]; wid: string; onAdd: (s: TaskStatus) => void; onMove: (t: Task, s: TaskStatus) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section aria-label={`${STATUS_LABEL[status]} column`} data-testid={`column-${status}`} className="flex w-[17.5rem] shrink-0 flex-col rounded-2xl bg-slate-100/80 sm:w-72">
      <header className="flex items-center justify-between px-3.5 pb-2 pt-3">
        <h3 className="flex items-center gap-2 text-sm font-bold"><span className={cn("size-2.5 rounded-full", STATUS_STYLE[status].dot)} aria-hidden />{STATUS_LABEL[status]}<span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-muted">{tasks.length}</span></h3>
        <button onClick={() => onAdd(status)} aria-label={`Add task to ${STATUS_LABEL[status]}`} className="rounded-md p-1 text-muted hover:bg-white hover:text-text"><Plus className="size-4" /></button>
      </header>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className={cn("min-h-24 flex-1 space-y-2.5 rounded-b-2xl p-2.5 pt-1 transition-colors", isOver && "bg-brand-50")}>
          {tasks.map((t) => <SortableCard key={t.id} task={t} wid={wid} onMove={(s) => onMove(t, s)} />)}
          {tasks.length === 0 && <li className="pointer-events-none rounded-xl border border-dashed border-ink-200 px-3 py-6 text-center text-xs text-muted">Drop tasks here</li>}
        </ul>
      </SortableContext>
    </section>
  );
}

interface BoardProps {
  tasks: Task[];
  wid: string;
  onAdd: (status: TaskStatus) => void;
  /** Persist a move. beforeTaskId = the task the card now sits directly above (null = bottom of column). */
  onMove: (taskId: string, status: TaskStatus, beforeTaskId: string | null) => void;
}

export function KanbanBoard({ tasks, wid, onAdd, onMove }: BoardProps) {
  const [cols, setCols] = useState<Columns>(() => groupByStatus(tasks));
  const [active, setActive] = useState<Task | null>(null);

  // Server state is the source of truth whenever the user isn't mid-drag.
  useEffect(() => { if (!active) setCols(groupByStatus(tasks)); }, [tasks, active]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragStart = (e: DragStartEvent) => setActive(tasks.find((t) => t.id === e.active.id) ?? null);

  function onDragOver({ active: a, over }: DragOverEvent) {
    if (!over) return;
    setCols((prev) => {
      const from = findContainer(prev, String(a.id));
      const to = findContainer(prev, String(over.id));
      if (!from || !to || from === to) return prev;
      const moving = prev[from].find((t) => t.id === a.id)!;
      const overIndex = prev[to].findIndex((t) => t.id === over.id);
      const insertAt = overIndex >= 0 ? overIndex : prev[to].length;
      return {
        ...prev,
        [from]: prev[from].filter((t) => t.id !== a.id),
        [to]: [...prev[to].slice(0, insertAt), { ...moving, status: to }, ...prev[to].slice(insertAt)],
      };
    });
  }

  function onDragEnd({ active: a, over }: DragEndEvent) {
    const original = tasks.find((t) => t.id === a.id);
    setActive(null);
    if (!over || !original) return setCols(groupByStatus(tasks));
    let next = cols;
    const container = findContainer(next, String(a.id));
    const overContainer = findContainer(next, String(over.id));
    if (!container || !overContainer) return setCols(groupByStatus(tasks));
    if (container === overContainer) {
      const oldIndex = next[container].findIndex((t) => t.id === a.id);
      const newIndex = next[container].findIndex((t) => t.id === over.id);
      if (newIndex >= 0 && oldIndex !== newIndex) next = { ...next, [container]: arrayMove(next[container], oldIndex, newIndex) };
    }
    setCols(next);
    const list = next[container];
    const index = list.findIndex((t) => t.id === a.id);
    const before = list[index + 1]?.id ?? null;
    const unchanged = container === original.status && before === (groupByStatus(tasks)[container][groupByStatus(tasks)[container].findIndex((t) => t.id === a.id) + 1]?.id ?? null);
    if (!unchanged) onMove(String(a.id), container, before);
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => { setActive(null); setCols(groupByStatus(tasks)); }}>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" data-testid="kanban-board">
        {TASK_STATUSES.map((s) => (
          <Column key={s} status={s} tasks={cols[s]} wid={wid} onAdd={onAdd}
            onMove={(t, status) => onMove(t.id, status, null)} />
        ))}
      </div>
      <DragOverlay>{active ? <CardBody task={active} wid={wid} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}
