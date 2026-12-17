
import type { CookieOptions } from "express";
import { env } from "../../config/env";

export const ACCESS_COOKIE_NAME = "flowdesk_access";

export const accessCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/v1",
  maxAge: 15 * 60 * 1000,
};
