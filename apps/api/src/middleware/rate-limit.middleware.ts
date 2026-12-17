import { rateLimit } from "express-rate-limit";
import { env } from "../config/env";

const common = {
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => !env.RATE_LIMIT_ENABLED,
} as const;

export const apiRateLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: { success: false, code: "RATE_LIMITED", message: "Too many requests. Please slow down." },
});

/** Strict limiter for credential endpoints. Successful logins don't count. */
export const authRateLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    code: "RATE_LIMITED",
    message: "Too many authentication attempts. Please try again later.",
  },
});
