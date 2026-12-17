import { Compass } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/States";

export default function NotFoundPage({ inApp }: { inApp?: boolean }) {
  const { workspaceId } = useParams();
  const body = (
    <EmptyState icon={Compass} title="Page not found" action={<Link to={inApp && workspaceId ? `/w/${workspaceId}` : "/"}><Button>{inApp ? "Back to workspace" : "Go home"}</Button></Link>}>
      The page you’re looking for doesn’t exist or was moved.
    </EmptyState>
  );
  return inApp ? body : <div className="grid min-h-full place-items-center p-6"><div className="w-full max-w-lg">{body}</div></div>;
}
