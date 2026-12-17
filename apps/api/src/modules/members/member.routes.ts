import { Router } from "express";
import * as c from "./member.controller";

/** Mounted under /workspaces/:workspaceId (membership already verified). */
export const membersRouter = Router({ mergeParams: true });
membersRouter.get("/members", c.list);
membersRouter.patch("/members/:userId", c.changeRole);
membersRouter.delete("/members/:userId", c.remove);
membersRouter.get("/invitations", c.listInvitations);
membersRouter.post("/invitations", c.invite);
membersRouter.delete("/invitations/:invitationId", c.revokeInvitation);

/** Mounted under /invitations (invitee-facing). */
export const myInvitationsRouter = Router();
myInvitationsRouter.get("/mine", c.myInvitations);
myInvitationsRouter.post("/accept", c.acceptByToken);
myInvitationsRouter.get("/preview/:token", c.previewInvitation);
myInvitationsRouter.post("/:id/accept", c.acceptById);
myInvitationsRouter.delete("/:id", c.decline);
