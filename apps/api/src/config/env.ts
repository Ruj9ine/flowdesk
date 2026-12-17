import "dotenv/config";
import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0"])
  .transform((v) => v === "true" || v === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),

  /** Browser origin(s) allowed to call the API, comma separated. */
  CLIENT_URL: z.string().min(1).default("http://localhost:5173"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

  ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),

  /** "lax" for same-site deployments (recommended: proxy the API through the web origin). */
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_ENABLED: bool.default(true),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  console.error(JSON.stringify(z.flattenError(parsed.error).fieldErrors, null, 2));
  process.exit(1);
}

export const env = parsed.data;

/** Normalised list of allowed browser origins. */
export const clientOrigins = env.CLIENT_URL.split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

if (env.NODE_ENV === "production") {
  const problems: string[] = [];
  if (/change-me|secret-secret|test-secret/i.test(env.JWT_SECRET)) problems.push("JWT_SECRET looks like a placeholder");
  if (clientOrigins.some((o) => !o.startsWith("https://"))) problems.push("CLIENT_URL must use https:// in production");
  if (problems.length) {
    console.error(`Unsafe production configuration: ${problems.join("; ")}`);
    process.exit(1);
  }
}
