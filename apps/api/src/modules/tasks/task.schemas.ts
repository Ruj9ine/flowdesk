import { z } from "zod";
import {
  csvOf, dateInput, optionalText, paginationQuery, sortOrder, taskPriority, taskStatus,
} from "../../lib/schemas";

export const createTaskSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: optionalText(5000).optional(),
  status: taskStatus.optional(),
  priority: taskPriority.optional(),
  assigneeId: z.string().min(1).nullable().optional(),
  dueDate: dateInput.nullable().optional(),
});

export const updateTaskSchema = createTaskSchema
  .omit({ projectId: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const moveTaskSchema = z.object({
  status: taskStatus,
  /** Place the task immediately before this task in the destination column; null/absent = end of column. */
  beforeTaskId: z.string().min(1).nullable().optional(),
});

export const listTasksQuery = paginationQuery.extend({
  projectId: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  status: csvOf(taskStatus).optional(),
  priority: csvOf(taskPriority).optional(),
  /** a user id, "me" or "unassigned" */
  assigneeId: z.string().optional(),
  overdue: z.enum(["true", "false"]).optional(),
  dueBefore: dateInput.optional(),
  dueAfter: dateInput.optional(),
  sort: z.enum(["position", "createdAt", "updatedAt", "dueDate", "priority", "title"]).default("createdAt"),
  order: sortOrder,
});
