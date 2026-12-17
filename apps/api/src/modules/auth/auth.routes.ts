import { Router } from "express";
import { authRateLimiter } from "../../middleware/rate-limit.middleware";
import { requireAuth } from "./auth.middleware";
import * as c from "./auth.controller";

export const authRouter = Router();

authRouter.post("/register", authRateLimiter, c.register);
authRouter.post("/login", authRateLimiter, c.login);
authRouter.post("/refresh", authRateLimiter, c.refresh);
authRouter.post("/logout", c.logout);
authRouter.get("/me", requireAuth, c.me);
authRouter.patch("/me", requireAuth, c.updateMe);
authRouter.post("/me/password", authRateLimiter, requireAuth, c.changePassword);
