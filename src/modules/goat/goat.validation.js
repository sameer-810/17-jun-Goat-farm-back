import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
} from "../../utils/validationPrimitives.js";

const empty = z.object({});

const ownershipSchema = z.object({
  type: z.enum(["farm", "client"]).default("farm"),
  clientUserId: objectIdSchema.optional().nullable(),
  clientName: z.string().optional(),
});

const dateLike = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
  .optional()
  .nullable();

export const registerGoatSchema = z.object({
  body: z.object({
    name: z.string().trim().optional(),
    earTagNo: z.string().trim().optional(),
    breed: z.string().trim().optional(),
    color: z.string().trim().optional(),
    gender: z.enum(["male", "female"]),
    dateOfBirth: dateLike,
    photo: z.string().optional(),
    purchasePrice: z.number().min(0).optional(),
    currentValue: z.number().min(0).optional(),
    weightKg: z.number().positive().optional(),
    ownership: ownershipSchema.optional(),
    sireId: objectIdSchema.optional().nullable(),
    damId: objectIdSchema.optional().nullable(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});

export const updateGoatSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().optional(),
    earTagNo: z.string().trim().optional(),
    breed: z.string().trim().optional(),
    color: z.string().trim().optional(),
    gender: z.enum(["male", "female"]).optional(),
    dateOfBirth: dateLike,
    photo: z.string().optional(),
    purchasePrice: z.number().min(0).optional(),
    currentValue: z.number().min(0).optional(),
    ownership: ownershipSchema.optional(),
    sireId: objectIdSchema.optional().nullable(),
    damId: objectIdSchema.optional().nullable(),
    status: z.enum(["active", "sold", "deceased", "transferred"]).optional(),
    notes: z.string().optional(),
  }),
  query: empty,
});

export const listGoatsSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    ownershipType: z.enum(["farm", "client"]).optional(),
    clientUserId: objectIdSchema.optional(),
    gender: z.enum(["male", "female"]).optional(),
    breed: z.string().trim().optional(),
    status: z.enum(["active", "sold", "deceased", "transferred"]).optional(),
    healthStatus: z
      .enum(["healthy", "under_treatment", "critical", "recovered"])
      .optional(),
    search: z.string().trim().optional(),
  }),
  body: empty,
  params: empty,
});

export const goatIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const qrTokenParamSchema = z.object({
  params: z.object({ qrToken: z.string().min(8) }),
  query: empty,
  body: empty,
});

export const addWeightSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    weightKg: z.number().positive(),
    note: z.string().optional(),
  }),
  query: empty,
});

export const updateWeightSchema = z.object({
  params: z.object({ id: objectIdSchema, weightId: objectIdSchema }),
  body: z
    .object({
      weightKg: z.number().positive().optional(),
      note: z.string().optional(),
    })
    .refine((b) => Object.keys(b).length > 0, {
      message: "Provide weightKg and/or note to update",
    }),
  query: empty,
});

export const weightIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema, weightId: objectIdSchema }),
  query: empty,
  body: empty,
});
