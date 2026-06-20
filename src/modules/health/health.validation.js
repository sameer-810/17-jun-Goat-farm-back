import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
} from "../../utils/validationPrimitives.js";
import { HEALTH_TYPES } from "./health.model.js";

const empty = z.object({});
const typeEnum = z.enum(HEALTH_TYPES);
const healthStatusEnum = z.enum([
  "healthy",
  "under_treatment",
  "critical",
  "recovered",
]);
const dateLike = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/));
const attachmentSchema = z.object({
  url: z.string().min(1),
  type: z.enum(["image", "video", "document"]).optional(),
});

export const createRecordSchema = z.object({
  body: z.object({
    goatId: objectIdSchema,
    type: typeEnum,
    title: z.string().trim().min(2),
    description: z.string().optional(),
    medicine: z.string().optional(),
    dosage: z.string().optional(),
    vetNotes: z.string().optional(),
    appliedHealthStatus: healthStatusEnum.optional(),
    performedAt: dateLike.optional(),
    dueDate: dateLike.optional(),
    attachments: z.array(attachmentSchema).optional(),
  }),
  query: empty,
  params: empty,
});

export const completeScheduledSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    medicine: z.string().optional(),
    dosage: z.string().optional(),
    vetNotes: z.string().optional(),
    nextDueDate: dateLike.optional(),
  }),
  query: empty,
});

export const cancelRecordSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    vetNotes: z.string().optional(),
  }),
  query: empty,
});

export const reopenRecordSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    dueDate: dateLike.optional(),
  }),
  query: empty,
});

export const updateRecordSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    title: z.string().trim().min(2).optional(),
    description: z.string().optional(),
    medicine: z.string().optional(),
    dosage: z.string().optional(),
    vetNotes: z.string().optional(),
    dueDate: dateLike.optional(),
    appliedHealthStatus: healthStatusEnum.optional(),
  }),
  query: empty,
});

export const listRecordsSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    goatId: objectIdSchema.optional(),
    type: typeEnum.optional(),
    status: z
      .enum(["completed", "scheduled", "overdue", "cancelled"])
      .optional(),
    from: dateLike.optional(),
    to: dateLike.optional(),
  }),
  body: empty,
  params: empty,
});

export const scheduleQuerySchema = z.object({
  query: z.object({
    from: dateLike.optional(),
    to: dateLike.optional(),
    goatId: objectIdSchema.optional(),
  }),
  body: empty,
  params: empty,
});

export const goatIdParamSchema = z.object({
  params: z.object({ goatId: objectIdSchema }),
  query: empty,
  body: empty,
});

export const recordIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});
