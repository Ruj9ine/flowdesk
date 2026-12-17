import { z } from "zod";

export const PROJECT_STATUSES = ["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"] as const;
export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"] as const;
export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const projectStatus = z.enum(PROJECT_STATUSES);
export const taskStatus = z.enum(TASK_STATUSES);
export const taskPriority = z.enum(TASK_PRIORITIES);

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
});

/** ISO date or date-time string -> Date. */
export const dateInput = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date")
  .transform((v) => new Date(v));

/** "A,B" -> ["A","B"] validated against an enum. */
export const csvOf = <T extends string>(item: z.ZodType<T>) =>
  z
    .string()
    .transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean))
    .pipe(z.array(item) as unknown as z.ZodType<T[], string[]>);

export const sortOrder = z.enum(["asc", "desc"]).default("desc");

/** Free text where "", whitespace and null all mean "no value". */
export const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().transform((v) => (v === "" || v === null ? null : v));
