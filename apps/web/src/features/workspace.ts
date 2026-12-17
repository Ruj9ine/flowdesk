import { useParams } from "react-router-dom";
import { useWorkspace } from "../lib/queries";
import { perms } from "../lib/permissions";

/** The workspace id comes from the URL so every page is linkable and refresh-safe. */
export function useWid() {
  const { workspaceId } = useParams();
  return workspaceId!;
}

export function useCurrentWorkspace() {
  const wid = useWid();
  const q = useWorkspace(wid);
  return { wid, workspace: q.data, role: q.data?.role, can: perms(q.data?.role), query: q };
}
