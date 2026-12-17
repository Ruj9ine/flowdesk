import type { ErrorRequestHandler } from "express";
import { env } from "../config/env";
import { AppError } from "../lib/errors";
import { logger } from "../lib/logger";

/** Single place where every failure becomes a consistent JSON response. */
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) return;

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  // body-parser errors (malformed JSON, payload too large)
  const status = typeof error?.status === "number" ? error.status : typeof error?.statusCode === "number" ? error.statusCode : 500;
  if (status >= 400 && status < 500) {
    res.status(status).json({
      success: false,
      code: error.type === "entity.parse.failed" ? "INVALID_JSON" : "BAD_REQUEST",
      message: error.type === "entity.parse.failed" ? "Request body is not valid JSON" : "Bad request",
    });
    return;
  }

  logger.error({ err: error, method: req.method, url: req.originalUrl }, "Unhandled error");
  res.status(500).json({
    success: false,
    code: "INTERNAL_ERROR",
    message: env.NODE_ENV === "production" ? "Internal server error" : String(error?.message ?? "Internal server error"),
  });
};
