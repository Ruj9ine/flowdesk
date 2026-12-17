import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ActivityList } from "../components/ActivityList";
import { TaskFormModal } from "../components/TaskFormModal";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Input, Select, Textarea } from "../components/ui/Field";
import { Card, CardHeader, PageHeader } from "../components/ui/Layout";
import { ConfirmDialog } from "../components/ui/Modal";
import { ErrorState, PageSkeleton } from "../components/ui/States";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../features/auth";
import { useCurrentWorkspace } from "../features/workspace";
import { errorMessage } from "../lib/api";
import { formatDate, fromDateInput, PRIORITY_LABEL, STATUS_LABEL, timeAgo, toDateInput } from "../lib/format";
import {
  useActivity, useAddComment, useComments, useDeleteComment, useDeleteTask, useEditComment, useMembers, useTask, useUpdateTask,
} from "../lib/queries";
import { TASK_PRIORITIES, TASK_STATUSES, type Comment, type TaskPriority, type TaskStatus } from "../lib/types";
import { hasRole } from "../lib/permissions";

function CommentItem({ c, wid, tid, canDelete, mine }: { c: Comment; wid: string; tid: string; canDelete: boolean; mine: boolean }) {
  const toast = useToast();
  const edit = useEditComment(wid, tid);
  const del = useDeleteComment(wid, tid);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(c.content);
  return (
    <li className="flex gap-3 px-5 py-4" data-testid="comment">
      <Avatar name={c.author.name} />
      <div className="min-w-0 flex-1">
        <p className="text-sm"><span className="font-semibold">{c.author.name}</span> <span className="text-xs text-muted">{timeAgo(c.createdAt)}{c.updatedAt !== c.createdAt && " · edited"}</span></p>
        {editing ? (
          <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); edit.mutate({ id: c.id, content: text }, { onSuccess: () => setEditing(false), onError: (er) => toast.error(errorMessage(er)) }); }}>
            <Textarea label="Edit comment" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex gap-2"><Button size="sm" type="submit" loading={edit.isPending} disabled={!text.trim()}>Save</Button><Button size="sm" variant="secondary" onClick={() => { setEditing(false); setText(c.content); }}>Cancel</Button></div>
          </form>
        ) : <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.content}</p>}
        {!editing && (mine || canDelete) && (
          <div className="mt-1.5 flex gap-3 text-xs font-semibold text-muted">
            {mine && <button className="hover:text-text" onClick={() => setEditing(true)}>Edit</button>}
            <button className="hover:text-rose-600" disabled={del.isPending} onClick={() => del.mutate(c.id, { onError: (er) => toast.error(errorMessage(er)), onSuccess: () => toast.success("Comment deleted") })}>Delete</button>
          </div>
        )}
      </div>
    </li>
  );
}

export default function TaskDetailPage() {
  const { wid, role } = useCurrentWorkspace();
  const { taskId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const task = useTask(wid, taskId);
  const members = useMembers(wid);
  const comments = useComments(wid, taskId);
  const activity = useActivity(wid, { entityType: "task", entityId: taskId, pageSize: 15 });
  const update = useUpdateTask(wid);
  const del = useDeleteTask(wid);
  const add = useAddComment(wid, taskId ?? "");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [text, setText] = useState("");

  if (task.isLoading) return <PageSkeleton />;
  if (task.error || !task.data) {
    return <div className="space-y-4"><ErrorState message={(task.error as { response?: { status?: number } })?.response?.status === 404 ? "This task doesn’t exist." : errorMessage(task.error)} onRetry={() => void task.refetch()} /><Link to={`/w/${wid}/tasks`}><Button variant="secondary">Back to tasks</Button></Link></div>;
  }
  const t = task.data;
  const canDeleteTask = hasRole(role, "ADMIN") || t.createdBy.id === user?.id;
  const patch = (body: object, msg = "Task updated") => update.mutate({ id: t.id, ...body }, { onSuccess: () => toast.success(msg), onError: (e) => toast.error(errorMessage(e)) });

  function postComment(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    add.mutate(text.trim(), { onSuccess: () => { setText(""); toast.success("Comment added"); }, onError: (er) => toast.error(errorMessage(er)) });
  }

  return (
    <>
      <PageHeader
        back={<Link to={`/w/${wid}/projects/${t.projectId}`} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden /> {t.project.name}</Link>}
        title={t.title}
        actions={<>
          <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-4" aria-hidden /> Edit</Button>
          {canDeleteTask && <Button variant="secondary" onClick={() => setConfirmDelete(true)} aria-label="Delete task"><Trash2 className="size-4 text-rose-600" aria-hidden /></Button>}
        </>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader title="Description" /><div className="p-5 text-sm">{t.description ? <p className="whitespace-pre-wrap break-words">{t.description}</p> : <p className="text-muted">No description provided.</p>}</div></Card>

          <Card>
            <CardHeader title="Comments" subtitle={`${comments.data?.length ?? 0} on this task`} />
            {comments.isLoading ? <p className="p-5 text-sm text-muted">Loading comments…</p> : comments.error ? <div className="p-5"><ErrorState message={errorMessage(comments.error)} onRetry={() => void comments.refetch()} /></div> : !comments.data?.length ? <p className="px-5 py-6 text-sm text-muted">No comments yet. Start the conversation.</p> : (
              <ul className="divide-y divide-line">{comments.data.map((c) => <CommentItem key={c.id} c={c} wid={wid} tid={t.id} mine={c.author.id === user?.id} canDelete={c.author.id === user?.id || hasRole(role, "ADMIN")} />)}</ul>
            )}
            <form onSubmit={postComment} className="space-y-3 border-t border-line p-5">
              <Textarea label="Add a comment" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" maxLength={5000} />
              <div className="flex justify-end"><Button type="submit" loading={add.isPending} disabled={!text.trim()}>Post comment</Button></div>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <div className="space-y-4 p-5">
              <Select label="Status" value={t.status} onChange={(e) => patch({ status: e.target.value as TaskStatus })}>{TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</Select>
              <Select label="Priority" value={t.priority} onChange={(e) => patch({ priority: e.target.value as TaskPriority })}>{TASK_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</Select>
              <Select label="Assignee" value={t.assigneeId ?? ""} onChange={(e) => patch({ assigneeId: e.target.value || null }, e.target.value ? "Task assigned" : "Task unassigned")}>
                <option value="">Unassigned</option>{members.data?.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </Select>
              <Input label="Due date" type="date" value={toDateInput(t.dueDate)} onChange={(e) => patch({ dueDate: fromDateInput(e.target.value) })} />
              <dl className="space-y-1.5 border-t border-line pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Created by</dt><dd className="font-semibold">{t.createdBy.name}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Created</dt><dd className="font-semibold">{formatDate(t.createdAt, true)}</dd></div>
                {t.completedAt && <div className="flex justify-between"><dt className="text-muted">Completed</dt><dd className="font-semibold">{formatDate(t.completedAt, true)}</dd></div>}
              </dl>
            </div>
          </Card>
          <Card><CardHeader title="Activity" />{activity.data ? <ActivityList items={activity.data.activity} empty="No activity recorded." /> : <p className="px-5 py-6 text-sm text-muted">Loading…</p>}</Card>
        </div>
      </div>

      {editing && <TaskFormModal open onClose={() => setEditing(false)} wid={wid} task={t} />}
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this task?" confirmLabel="Delete task" loading={del.isPending}
        message={<>“{t.title}” and its comments will be permanently deleted.</>}
        onConfirm={() => del.mutate(t.id, { onSuccess: () => { toast.success("Task deleted"); navigate(`/w/${wid}/projects/${t.projectId}`, { replace: true }); }, onError: (e) => { toast.error(errorMessage(e)); setConfirmDelete(false); } })} />
    </>
  );
}
