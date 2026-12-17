import type { RequestHandler } from "express";
import { clientOrigins } from "../config/env";
import { AppError } from "../lib/errors";

export const CSRF_HEADER = "x-requested-with";
export const CSRF_VALUE = "flowdesk";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF / origin protection for cookie-authenticated APIs:
 *  1. State-changing requests must carry a custom header. Browsers will not
 *     attach one cross-origin without a CORS preflight, which we deny.
 *  2. If an Origin header is present it must be an allowed client origin.
 * This is layered on top of SameSite cookies.
 */
export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE.has(req.method)) return next();

  const origin = req.headers.origin;
  if (origin && !clientOrigins.includes(origin.replace(/\/$/, ""))) {
    return next(new AppError(403, "Origin not allowed", "CSRF_ORIGIN"));
  }
  if (req.headers[CSRF_HEADER] !== CSRF_VALUE) {
    return next(new AppError(403, "Missing CSRF header", "CSRF_HEADER"));
  }
  next();
};
