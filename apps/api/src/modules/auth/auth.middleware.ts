
import type { RequestHandler } from "express";
import {
  ACCESS_COOKIE_NAME,
} from "./auth.cookies";
import { verifyAccessToken } from "./token";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE_NAME];

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return;
  }

  const userId = verifyAccessToken(token);

  if (!userId) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
    return;
  }

  req.userId = userId;
  next();
};
