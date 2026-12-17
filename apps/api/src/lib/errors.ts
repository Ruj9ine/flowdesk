import { z } from "zod";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code = "ERROR",
    public details?: unknown
  ) {
    super(message);
  }
}

export const badRequest = (m: string, d?: unknown) => new AppError(400, m, "BAD_REQUEST", d);
export const unauthorized = (m = "Authentication required") => new AppError(401, m, "UNAUTHORIZED");
export const forbidden = (m = "You do not have permission to perform this action") =>
  new AppError(403, m, "FORBIDDEN");
export const notFound = (m = "Resource not found") => new AppError(404, m, "NOT_FOUND");
export const conflict = (m: string) => new AppError(409, m, "CONFLICT");

/** Validate untrusted input with Zod, throwing a 422 with field errors. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const flat = z.flattenError(result.error);
    const first = Object.values(flat.fieldErrors).flat()[0] ?? flat.formErrors[0] ?? "Invalid input";
    throw new AppError(422, String(first), "VALIDATION_ERROR", flat.fieldErrors);
  }
  return result.data;
}
