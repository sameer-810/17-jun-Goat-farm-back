import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
} from "../../utils/validationPrimitives.js";

const empty = z.object({});
const dateLike = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/));

export const createBuyerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2),
    phone: z.string().trim().optional(),
    address: z.string().optional(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});

export const listBuyersSchema = z.object({
  query: z.object({ search: z.string().trim().optional() }),
  body: empty,
  params: empty,
});

export const sellGoatSchema = z.object({
  body: z.object({
    goatId: objectIdSchema,
    buyerId: objectIdSchema.optional().nullable(),
    buyerName: z.string().trim().optional(),
    buyerPhone: z.string().trim().optional(),
    salePrice: z.number().positive(),
    saleDate: dateLike.optional(),
    paymentStatus: z.enum(["paid", "pending"]).optional(),
    paymentMethod: z.string().optional(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});

export const listSalesSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    from: dateLike.optional(),
    to: dateLike.optional(),
  }),
  body: empty,
  params: empty,
});

export const saleIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const buyerIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const updateBuyerSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      name: z.string().trim().min(2).optional(),
      phone: z.string().trim().optional(),
      address: z.string().optional(),
      notes: z.string().optional(),
    })
    .refine((b) => Object.keys(b).length > 0, {
      message: "Provide at least one field to update",
    }),
  query: empty,
});
