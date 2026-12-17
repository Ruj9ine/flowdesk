import type { CookieOptions, Response } from "express";
import { env } from "../../config/env";

export const ACCESS_COOKIE_NAME = "flowdesk_access";
export const REFRESH_COOKIE_NAME = "flowdesk_refresh";

const base: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production" || env.COOKIE_SAMESITE === "none",
  sameSite: env.COOKIE_SAMESITE,
};

export const accessCookieOptions: CookieOptions = {
  ...base,
  path: "/api/v1",
  maxAge: env.ACCESS_TOKEN_MINUTES * 60_000,
};

/** The refresh cookie is only ever sent to the auth endpoints. */
export const refreshCookieOptions: CookieOptions = {
  ...base,
  path: "/api/v1/auth",
  maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000,
};

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, accessCookieOptions);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);
}

export function clearAuthCookies(res: Response) {
  const { maxAge: _a, ...access } = accessCookieOptions;
  const { maxAge: _r, ...refresh } = refreshCookieOptions;
  res.clearCookie(ACCESS_COOKIE_NAME, access);
  res.clearCookie(REFRESH_COOKIE_NAME, refresh);
}
