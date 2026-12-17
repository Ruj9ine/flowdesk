import type { Request, Response } from "express";
import { ok } from "../../lib/http";
import { parse } from "../../lib/errors";
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
} from "./auth.cookies";
import * as service from "./auth.service";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "./auth.schemas";

const ua = (req: Request) => req.get("user-agent");

export async function register(req: Request, res: Response) {
  const { user, session } = await service.register(parse(registerSchema, req.body), ua(req));
  setAuthCookies(res, session.accessToken, session.refreshToken);
  ok(res, { user }, 201);
}

export async function login(req: Request, res: Response) {
  const { user, session } = await service.login(parse(loginSchema, req.body), ua(req));
  setAuthCookies(res, session.accessToken, session.refreshToken);
  ok(res, { user });
}

export async function refresh(req: Request, res: Response) {
  try {
    const session = await service.refresh(req.cookies?.[REFRESH_COOKIE_NAME], ua(req));
    setAuthCookies(res, session.accessToken, session.refreshToken);
    ok(res, { refreshed: true });
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
}

export async function logout(req: Request, res: Response) {
  await service.logout(req.cookies?.[REFRESH_COOKIE_NAME]);
  clearAuthCookies(res);
  ok(res, { loggedOut: true });
}

export async function me(req: Request, res: Response) {
  ok(res, { user: await service.getCurrentUser(req.userId!) });
}

export async function updateMe(req: Request, res: Response) {
  const { name } = parse(updateProfileSchema, req.body);
  ok(res, { user: await service.updateProfile(req.userId!, name) });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
  const session = await service.changePassword(req.userId!, currentPassword, newPassword, ua(req));
  setAuthCookies(res, session.accessToken, session.refreshToken);
  ok(res, { changed: true });
}
