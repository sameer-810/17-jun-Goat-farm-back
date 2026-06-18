import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
} from "../../utils/validationPrimitives.js";
import { TASK_TYPES } from "./task.model.js";

const empty = z.object({});
const typeEnum = z.enum(TASK_TYPES);
const dateLike = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/));

export const assignTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2),
    type: typeEnum.optional(),
    description: z.string().optional(),
    goatId: objectIdSchema.optional().nullable(),
    assignedTo: objectIdSchema,
    dueDate: dateLike,
    priority: z.enum(["low", "normal", "high"]).optional(),
  }),
  query: empty,
  params: empty,
});

export const updateTaskSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    title: z.string().trim().min(2).optional(),
    type: typeEnum.optional(),
    description: z.string().optional(),
    goatId: objectIdSchema.optional().nullable(),
    assignedTo: objectIdSchema.optional(),
    dueDate: dateLike.optional(),
    priority: z.enum(["low", "normal", "high"]).optional(),
  }),
  query: empty,
});

export const listTasksSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    status: z
      .enum(["pending", "in_progress", "submitted", "approved", "rejected"])
      .optional(),
    assignedTo: objectIdSchema.optional(),
    type: typeEnum.optional(),
    goatId: objectIdSchema.optional(),
    from: dateLike.optional(),
    to: dateLike.optional(),
  }),
  body: empty,
  params: empty,
});

export const taskIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const completeTaskSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    proof: z
      .array(
        z.object({
          url: z.string().min(1),
          type: z.enum(["image", "video"]).optional(),
        }),
      )
      .optional(),
    workerNote: z.string().optional(),
  }),
  query: empty,
});

export const approveTaskSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({ publishToClient: z.boolean().optional() }),
  query: empty,
});

export const rejectTaskSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({ reason: z.string().min(2) }),
  query: empty,
});
