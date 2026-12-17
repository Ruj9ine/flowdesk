import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { conflict, unauthorized, badRequest } from "../../lib/errors";
import { publicUserSelect } from "../../lib/serializers";
import { comparePassword, hashPassword } from "./password";
import { createAccessToken, generateOpaqueToken, hashToken } from "./token";
import type { RegisterInput, LoginInput } from "./auth.schemas";

// Used to equalise timing when the account does not exist.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("flowdesk-timing-equaliser"));

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
}

async function issueSession(userId: string, userAgent?: string): Promise<IssuedSession> {
  const refreshToken = generateOpaqueToken();
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      userAgent: userAgent?.slice(0, 255),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86_400_000),
    },
  });
  return { accessToken: createAccessToken(userId), refreshToken };
}

export async function register(input: RegisterInput, userAgent?: string) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw conflict("An account with this email already exists");

  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password) },
    select: publicUserSelect,
  });
  return { user, session: await issueSession(user.id, userAgent) };
}

export async function login(input: LoginInput, userAgent?: string) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const valid = await comparePassword(input.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) throw unauthorized("Invalid email or password");

  const { passwordHash: _omit, ...safe } = user;
  const { createdAt: _c, updatedAt: _u, ...publicUser } = safe;
  return { user: publicUser, session: await issueSession(user.id, userAgent) };
}

/** Rotate a refresh token. Re-use of a revoked token revokes every session of that user. */
export async function refresh(rawToken: string | undefined, userAgent?: string) {
  if (!rawToken) throw unauthorized("Missing refresh token");
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(rawToken) } });
  if (!session) throw unauthorized("Invalid refresh token");

  if (session.revokedAt) {
    await prisma.session.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized("Refresh token reuse detected. Please sign in again.");
  }
  if (session.expiresAt < new Date()) throw unauthorized("Session expired");

  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  return issueSession(session.userId, userAgent);
}

export async function logout(rawToken: string | undefined) {
  if (!rawToken) return;
  await prisma.session.updateMany({
    where: { tokenHash: hashToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...publicUserSelect, createdAt: true },
  });
  if (!user) throw unauthorized("Account no longer exists");
  return user;
}

export async function updateProfile(userId: string, name: string) {
  return prisma.user.update({ where: { id: userId }, data: { name }, select: publicUserSelect });
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  userAgent?: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  if (!(await comparePassword(currentPassword, user.passwordHash))) {
    throw badRequest("Current password is incorrect");
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } }),
    prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  return issueSession(userId, userAgent); // all other devices are signed out
}
