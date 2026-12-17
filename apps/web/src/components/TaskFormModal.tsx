import { useState, type FormEvent } from "react";
import { toApiError } from "../lib/api";
import { fromDateInput, PRIORITY_LABEL, STATUS_LABEL, toDateInput } from "../lib/format";
import { useCreateTask, useMembers, useProjects, useUpdateTask } from "../lib/queries";
import { TASK_PRIORITIES, TASK_STATUSES, type Task, type TaskPriority, type TaskStatus } from "../lib/types";
import { Button } from "./ui/Button";
import { Input, Select, Textarea } from "./ui/Field";
import { Modal } from "./ui/Modal";
import { useToast } from "./ui/Toast";

interface Props {
  open: boolean;
  onClose: () => void;
  wid: string;
  /** Fix the project (hides the project picker). */
  projectId?: string;
  defaultStatus?: TaskStatus;
  /** When set the modal edits this task instead of creating one. */
  task?: Task;
}

export function TaskFormModal({ open, onClose, wid, projectId, defaultStatus = "TODO", task }: Props) {
  const toast = useToast();
  const members = useMembers(wid);
  const projects = useProjects(wid, { pageSize: 100, sort: "name", order: "asc" });
  const create = useCreateTask(wid);
  const update = useUpdateTask(wid);

  const [form, setForm] = useState({
    projectId: task?.projectId ?? projectId ?? "",
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: (task?.status ?? defaultStatus) as TaskStatus,
    priority: (task?.priority ?? "MEDIUM") as TaskPriority,
    assigneeId: task?.assigneeId ?? "",
    dueDate: toDateInput(task?.dueDate),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.title.trim()) next.title = "Title is required";
    if (!task && !form.projectId) next.projectId = "Choose a project";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      status: form.status,
      priority: form.priority,
      assigneeId: form.assigneeId || null,
      dueDate: fromDateInput(form.dueDate),
    };
    try {
      if (task) {
        await update.mutateAsync({ id: task.id, ...body });
        toast.success("Task updated");
      } else {
        await create.mutateAsync({ projectId: form.projectId, ...body });
        toast.success("Task created");
      }
      onClose();
    } catch (err) {
      const apiErr = toApiError(err);
      const fe = apiErr.fieldErrors ?? {};
      setErrors(Object.keys(fe).length ? Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0] ?? ""])) : { form: apiErr.message });
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={task ? "Edit task" : "New task"} wide>
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errors.form}</div>}
        <Input label="Title" value={form.title} error={errors.title} onChange={(e) => set("title", e.target.value)} placeholder="What needs to be done?" maxLength={200} />
        <Textarea label="Description" value={form.description} error={errors.description} onChange={(e) => set("description", e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          {!task && !projectId && (
            <Select label="Project" value={form.projectId} error={errors.projectId} onChange={(e) => set("projectId", e.target.value)} wrapperClassName="sm:col-span-2">
              <option value="">Select a project…</option>
              {projects.data?.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}
          <Select label="Status" value={form.status} onChange={(e) => set("status", e.target.value as TaskStatus)}>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
          <Select label="Priority" value={form.priority} onChange={(e) => set("priority", e.target.value as TaskPriority)}>
            {TASK_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
          </Select>
          <Select label="Assignee" value={form.assigneeId} onChange={(e) => set("assigneeId", e.target.value)}>
            <option value="">Unassigned</option>
            {members.data?.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
          </Select>
          <Input label="Due date" type="date" value={form.dueDate} error={errors.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={create.isPending || update.isPending}>{task ? "Save changes" : "Create task"}</Button>
        </div>
      </form>
    </Modal>
  );
}
