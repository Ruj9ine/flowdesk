import { useState, type FormEvent } from "react";
import { toApiError } from "../lib/api";
import { PROJECT_STATUS_LABEL, fromDateInput, toDateInput } from "../lib/format";
import { useCreateProject, useUpdateProject } from "../lib/queries";
import { PROJECT_STATUSES, type Project, type ProjectStatus } from "../lib/types";
import { Button } from "./ui/Button";
import { Input, Select, Textarea } from "./ui/Field";
import { Modal } from "./ui/Modal";
import { useToast } from "./ui/Toast";

export function ProjectFormModal({ open, onClose, wid, project, onSaved }: { open: boolean; onClose: () => void; wid: string; project?: Project; onSaved?: (p: Project) => void }) {
  const toast = useToast();
  const create = useCreateProject(wid);
  const update = useUpdateProject(wid);
  const [form, setForm] = useState({
    name: project?.name ?? "", description: project?.description ?? "",
    status: (project?.status ?? "ACTIVE") as ProjectStatus, dueDate: toDateInput(project?.dueDate),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setErrors({ name: "Name must contain at least 2 characters" });
    const body = { name: form.name.trim(), description: form.description.trim() || null, status: form.status, dueDate: fromDateInput(form.dueDate) };
    try {
      const res = project ? await update.mutateAsync({ id: project.id, ...body }) : await create.mutateAsync(body);
      toast.success(project ? "Project updated" : "Project created");
      onSaved?.((res as { project: Project }).project);
      onClose();
    } catch (err) {
      const apiErr = toApiError(err);
      setErrors(apiErr.fieldErrors ? Object.fromEntries(Object.entries(apiErr.fieldErrors).map(([k, v]) => [k, v[0] ?? ""])) : { form: apiErr.message });
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={project ? "Edit project" : "New project"}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errors.form}</div>}
        <Input label="Project name" value={form.name} error={errors.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setErrors({}); }} maxLength={100} />
        <Textarea label="Description" value={form.description} error={errors.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}>
            {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABEL[s]}</option>)}
          </Select>
          <Input label="Deadline" type="date" value={form.dueDate} error={errors.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </div>
        <div className="flex justify-end gap-2 pt-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={create.isPending || update.isPending}>{project ? "Save changes" : "Create project"}</Button></div>
      </form>
    </Modal>
  );
}
