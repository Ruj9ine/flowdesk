import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Layout";
import { Spinner } from "../components/ui/Spinner";
import { ErrorState } from "../components/ui/States";
import { RoleBadge } from "../components/ui/Badge";
import { useToast } from "../components/ui/Toast";
import { api, errorMessage } from "../lib/api";
import { useAcceptInvitation } from "../lib/queries";
import type { MyInvitation } from "../lib/types";

export default function AcceptInvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const accept = useAcceptInvitation();
  const [invite, setInvite] = useState<MyInvitation | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    api.get(`/invitations/preview/${encodeURIComponent(token ?? "")}`)
      .then((r) => setInvite(r.data.data.invitation))
      .catch((e) => setError(errorMessage(e)));
  }, [token]);

  return (
    <div className="grid min-h-full place-items-center p-4">
      <div className="w-full max-w-md">
        {error ? (
          <div className="space-y-4"><ErrorState message={error} /><div className="text-center"><Link to="/workspaces"><Button variant="secondary">Go to my workspaces</Button></Link></div></div>
        ) : !invite ? <div className="grid place-items-center py-16"><Spinner label="Loading invitation" /></div> : (
          <Card className="p-6 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-xl bg-brand-50 text-brand-600"><MailCheck className="size-6" aria-hidden /></span>
            <h1 className="mt-4 text-xl font-extrabold">Join {invite.workspace.name}</h1>
            <p className="mt-1 text-sm text-muted">{invite.invitedBy.name} invited you as <RoleBadge role={invite.role} />.</p>
            {!invite.matchesCurrentUser && <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">This invitation was sent to <strong>{invite.email}</strong>. Sign in with that account to accept it.</p>}
            <Button className="mt-6 w-full" disabled={!invite.matchesCurrentUser} loading={accept.isPending}
              onClick={() => accept.mutate({ token }, { onSuccess: (r) => { toast.success(`Joined ${invite.workspace.name}`); navigate(`/w/${r.workspaceId}/dashboard`, { replace: true }); }, onError: (e) => toast.error(errorMessage(e)) })}>
              Accept invitation
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}
