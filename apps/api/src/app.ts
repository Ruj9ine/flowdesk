import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { clientOrigins, env } from "./config/env";
import { logger } from "./lib/logger";
import { prisma } from "./lib/prisma";
import { csrfProtection } from "./middleware/csrf.middleware";
import { errorHandler } from "./middleware/error.middleware";
import { notFoundHandler } from "./middleware/not-found.middleware";
import { apiRateLimiter } from "./middleware/rate-limit.middleware";
import { authRouter } from "./modules/auth/auth.routes";
import { requireAuth } from "./modules/auth/auth.middleware";
import { myInvitationsRouter } from "./modules/members/member.routes";
import { workspacesRouter } from "./modules/workspaces/workspace.routes";

const app = express();

app.disable("x-powered-by");
if (env.TRUST_PROXY > 0) app.set("trust proxy", env.TRUST_PROXY);

app.use(helmet());
app.use(cors({ origin: clientOrigins, credentials: true }));
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/api/v1/health" } }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

const api = express.Router();

api.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ success: true, message: "FlowDesk API is running", database: "up", timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ success: false, message: "Database unavailable", database: "down", timestamp: new Date().toISOString() });
  }
});

api.use(apiRateLimiter);
api.use(csrfProtection);
api.use("/auth", authRouter);
api.use("/workspaces", requireAuth, workspacesRouter);
api.use("/invitations", requireAuth, myInvitationsRouter);

app.use("/api/v1", api);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
