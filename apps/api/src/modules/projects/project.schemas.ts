import { z } from "zod";
import { csvOf, dateInput, optionalText, paginationQuery, projectStatus, sortOrder } from "../../lib/schemas";

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Name must contain at least 2 characters").max(100),
  description: optionalText(2000).optional(),
  status: projectStatus.optional(),
  dueDate: dateInput.nullable().optional(),
});

export const updateProjectSchema = createProjectSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const listProjectsQuery = paginationQuery.extend({
  q: z.string().trim().max(100).optional(),
  status: csvOf(projectStatus).optional(),
  sort: z.enum(["name", "createdAt", "updatedAt", "dueDate"]).default("createdAt"),
  order: sortOrder,
});
