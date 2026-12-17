import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type {
  ActivityItem, Analytics, Comment, Dashboard, Invitation, Member, MyInvitation, PageMeta, Project, Role, Task, Workspace,
} from "./types";

type Params = Record<string, string | number | boolean | undefined | null | string[]>;

const clean = (p: Params = {}) =>
  Object.fromEntries(
    Object.entries(p)
      .filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : v])
  );

const get = async <T,>(url: string, params?: Params) => (await api.get(url, { params: clean(params) })).data as { data: T; meta?: PageMeta };
const send = async <T,>(method: "post" | "patch" | "delete", url: string, body?: unknown) =>
  (await api.request({ method, url, data: body })).data.data as T;

/** Every query for a workspace lives under ["w", workspaceId, ...] so one invalidation refreshes all of it. */
export const wkey = (wid: string | undefined, ...rest: unknown[]) => ["w", wid, ...rest];

export function useWorkspaces(enabled = true) {
  return useQuery({ queryKey: ["workspaces"], enabled, queryFn: async () => (await get<{ workspaces: Workspace[] }>("/workspaces")).data.workspaces });
}
export function useWorkspace(wid?: string) {
  return useQuery({ queryKey: wkey(wid, "detail"), enabled: !!wid, queryFn: async () => (await get<{ workspace: Workspace }>(`/workspaces/${wid}`)).data.workspace });
}
export function useMembers(wid?: string) {
  return useQuery({ queryKey: wkey(wid, "members"), enabled: !!wid, queryFn: async () => (await get<{ members: Member[] }>(`/workspaces/${wid}/members`)).data.members });
}
export function useInvitations(wid?: string, enabled = true) {
  return useQuery({ queryKey: wkey(wid, "invitations"), enabled: !!wid && enabled, queryFn: async () => (await get<{ invitations: Invitation[] }>(`/workspaces/${wid}/invitations`)).data.invitations });
}
export function useMyInvitations() {
  return useQuery({ queryKey: ["my-invitations"], queryFn: async () => (await get<{ invitations: MyInvitation[] }>("/invitations/mine")).data.invitations });
}
export function useProjects(wid?: string, params?: Params) {
  return useQuery({
    queryKey: wkey(wid, "projects", params), enabled: !!wid, placeholderData: keepPreviousData,
    queryFn: async () => { const r = await get<{ projects: Project[] }>(`/workspaces/${wid}/projects`, params); return { projects: r.data.projects, meta: r.meta! }; },
  });
}
export function useProject(wid?: string, pid?: string) {
  return useQuery({ queryKey: wkey(wid, "project", pid), enabled: !!wid && !!pid, queryFn: async () => (await get<{ project: Project }>(`/workspaces/${wid}/projects/${pid}`)).data.project });
}
export function useTasks(wid?: string, params?: Params) {
  return useQuery({
    queryKey: wkey(wid, "tasks", params), enabled: !!wid, placeholderData: keepPreviousData,
    queryFn: async () => { const r = await get<{ tasks: Task[] }>(`/workspaces/${wid}/tasks`, params); return { tasks: r.data.tasks, meta: r.meta! }; },
  });
}
export function useTask(wid?: string, tid?: string) {
  return useQuery({ queryKey: wkey(wid, "task", tid), enabled: !!wid && !!tid, queryFn: async () => (await get<{ task: Task }>(`/workspaces/${wid}/tasks/${tid}`)).data.task });
}
export function useComments(wid?: string, tid?: string) {
  return useQuery({ queryKey: wkey(wid, "comments", tid), enabled: !!wid && !!tid, queryFn: async () => (await get<{ comments: Comment[] }>(`/workspaces/${wid}/tasks/${tid}/comments`, { pageSize: 200 })).data.comments });
}
export function useActivity(wid?: string, params?: Params) {
  return useQuery({
    queryKey: wkey(wid, "activity", params), enabled: !!wid,
    queryFn: async () => { const r = await get<{ activity: ActivityItem[] }>(`/workspaces/${wid}/activity`, params); return { activity: r.data.activity, meta: r.meta! }; },
  });
}
export function useDashboard(wid?: string) {
  return useQuery({ queryKey: wkey(wid, "dashboard"), enabled: !!wid, queryFn: async () => (await get<Dashboard>(`/workspaces/${wid}/dashboard`)).data });
}
export function useAnalytics(wid?: string) {
  return useQuery({ queryKey: wkey(wid, "analytics"), enabled: !!wid, queryFn: async () => (await get<Analytics>(`/workspaces/${wid}/analytics`)).data });
}

/** Mutation that refreshes everything in the workspace afterwards. */
function useWorkspaceMutation<TVars, TRes = unknown>(wid: string | undefined, fn: (v: TVars) => Promise<TRes>, extra: string[][] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["w", wid] });
      extra.forEach((k) => void qc.invalidateQueries({ queryKey: k }));
    },
  });
}

export const useCreateWorkspace = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { name: string; description?: string }) => send<{ workspace: Workspace }>("post", "/workspaces", v),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["workspaces"] }),
  });
};
export const useUpdateWorkspace = (wid: string) =>
  useWorkspaceMutation(wid, (v: { name?: string; description?: string | null }) => send("patch", `/workspaces/${wid}`, v), [["workspaces"]]);
export const useDeleteWorkspace = (wid: string) =>
  useWorkspaceMutation(wid, (v: { confirmName: string }) => send("delete", `/workspaces/${wid}`, v), [["workspaces"]]);

export const useInvite = (wid: string) =>
  useWorkspaceMutation(wid, (v: { email: string; role: Role }) => send<{ invitation: Invitation }>("post", `/workspaces/${wid}/invitations`, v));
export const useRevokeInvitation = (wid: string) =>
  useWorkspaceMutation(wid, (id: string) => send("delete", `/workspaces/${wid}/invitations/${id}`));
export const useChangeRole = (wid: string) =>
  useWorkspaceMutation(wid, (v: { userId: string; role: Role }) => send("patch", `/workspaces/${wid}/members/${v.userId}`, { role: v.role }));
export const useRemoveMember = (wid: string) =>
  useWorkspaceMutation(wid, (userId: string) => send("delete", `/workspaces/${wid}/members/${userId}`), [["workspaces"]]);

export const useAcceptInvitation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id?: string; token?: string }) =>
      v.id ? send<{ workspaceId: string }>("post", `/invitations/${v.id}/accept`) : send<{ workspaceId: string }>("post", "/invitations/accept", { token: v.token }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["workspaces"] }); void qc.invalidateQueries({ queryKey: ["my-invitations"] }); },
  });
};
export const useDeclineInvitation = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => send("delete", `/invitations/${id}`), onSuccess: () => void qc.invalidateQueries({ queryKey: ["my-invitations"] }) });
};

export const useCreateProject = (wid: string) => useWorkspaceMutation(wid, (v: object) => send<{ project: Project }>("post", `/workspaces/${wid}/projects`, v));
export const useUpdateProject = (wid: string) => useWorkspaceMutation(wid, (v: { id: string } & object) => { const { id, ...b } = v; return send<{ project: Project }>("patch", `/workspaces/${wid}/projects/${id}`, b); });
export const useDeleteProject = (wid: string) => useWorkspaceMutation(wid, (id: string) => send("delete", `/workspaces/${wid}/projects/${id}`));

export const useCreateTask = (wid: string) => useWorkspaceMutation(wid, (v: object) => send<{ task: Task }>("post", `/workspaces/${wid}/tasks`, v));
export const useUpdateTask = (wid: string) => useWorkspaceMutation(wid, (v: { id: string } & object) => { const { id, ...b } = v; return send<{ task: Task }>("patch", `/workspaces/${wid}/tasks/${id}`, b); });
export const useDeleteTask = (wid: string) => useWorkspaceMutation(wid, (id: string) => send("delete", `/workspaces/${wid}/tasks/${id}`));
export const useMoveTask = (wid: string) =>
  useWorkspaceMutation(wid, (v: { id: string; status: string; beforeTaskId: string | null }) => send<{ task: Task }>("post", `/workspaces/${wid}/tasks/${v.id}/move`, { status: v.status, beforeTaskId: v.beforeTaskId }));

export const useAddComment = (wid: string, tid: string) => useWorkspaceMutation(wid, (content: string) => send<{ comment: Comment }>("post", `/workspaces/${wid}/tasks/${tid}/comments`, { content }));
export const useEditComment = (wid: string, tid: string) => useWorkspaceMutation(wid, (v: { id: string; content: string }) => send("patch", `/workspaces/${wid}/tasks/${tid}/comments/${v.id}`, { content: v.content }));
export const useDeleteComment = (wid: string, tid: string) => useWorkspaceMutation(wid, (id: string) => send("delete", `/workspaces/${wid}/tasks/${tid}/comments/${id}`));
