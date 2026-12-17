import { z } from "zod";

const role = z.enum(["OWNER", "ADMIN", "MEMBER"]);

export const updateRoleSchema = z.object({ role });

export const inviteSchema = z.object({
  email: z.string().trim().max(254).pipe(z.email("Enter a valid email address")).transform((v) => v.toLowerCase()),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

export const acceptByTokenSchema = z.object({ token: z.string().min(10).max(200) });
