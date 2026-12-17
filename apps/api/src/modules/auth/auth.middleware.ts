import type { RequestHandler } from "express";
import { unauthorized } from "../../lib/errors";
import { ACCESS_COOKIE_NAME } from "./auth.cookies";
import { verifyAccessToken } from "./token";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE_NAME];
  if (!token) return next(unauthorized());
  const userId = verifyAccessToken(token);
  if (!userId) return next(unauthorized("Invalid or expired authentication token"));
  req.userId = userId;
  next();
};
