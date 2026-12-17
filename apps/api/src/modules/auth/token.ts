import { createHash, randomBytes } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../../config/env";

const TOKEN_ISSUER = "flowdesk-api";
const TOKEN_AUDIENCE = "flowdesk-web";

/** Short-lived stateless access token (subject = user id). */
export function createAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    expiresIn: `${env.ACCESS_TOKEN_MINUTES}m`,
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      algorithms: ["HS256"],
    }) as JwtPayload;
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** High-entropy opaque token for refresh sessions and invitations. */
export const generateOpaqueToken = () => randomBytes(32).toString("base64url");

/** Tokens are stored hashed so a database leak does not leak usable tokens. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
