
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../../config/env";

const TOKEN_ISSUER = "flowdesk-api";
const TOKEN_AUDIENCE = "flowdesk-web";

export function createAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    expiresIn: "15m",
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

export function verifyAccessToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    }) as JwtPayload;

    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
