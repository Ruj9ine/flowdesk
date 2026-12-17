import { Navigate } from "react-router-dom";
import { Spinner } from "../components/ui/Spinner";
import { ErrorState } from "../components/ui/States";
import { errorMessage } from "../lib/api";
import { LAST_WORKSPACE_KEY, storage } from "../lib/storage";
import { useWorkspaces } from "../lib/queries";

/** "/" → last used workspace, else the first one, else the workspace picker. */
export default function WorkspaceHomeRedirect() {
  const { data, isLoading, error, refetch } = useWorkspaces();
  if (isLoading) return <div className="grid h-full place-items-center"><Spinner label="Loading your workspaces" /></div>;
  if (error) return <div className="mx-auto max-w-lg p-6"><ErrorState message={errorMessage(error)} onRetry={() => void refetch()} /></div>;
  const last = storage.get(LAST_WORKSPACE_KEY);
  const target = data?.find((w) => w.id === last) ?? data?.[0];
  return <Navigate to={target ? `/w/${target.id}/dashboard` : "/workspaces"} replace />;
}
