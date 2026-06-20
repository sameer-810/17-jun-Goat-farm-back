import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
  booleanQuerySchema,
} from "../../utils/validationPrimitives.js";

const empty = z.object({});

export const createPackageSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2),
    monthlyAmount: z.number().positive(),
    description: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
  query: empty,
  params: empty,
});

export const updatePackageSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(2).optional(),
    monthlyAmount: z.number().positive().optional(),
    description: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
  query: empty,
});

export const listPackagesSchema = z.object({
  query: z.object({ includeInactive: booleanQuerySchema }),
  body: empty,
  params: empty,
});

export const generateInvoicesSchema = z.object({
  body: z.object({
    period: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
    dueInDays: z.number().int().min(0).max(60).optional(),
  }),
  query: empty,
  params: empty,
});

export const listInvoicesSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    status: z.enum(["due", "paid", "overdue", "cancelled"]).optional(),
    clientUserId: objectIdSchema.optional(),
    period: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
  }),
  body: empty,
  params: empty,
});

export const invoiceIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const confirmPaymentSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    razorpayOrderId: z.string().optional(),
    razorpayPaymentId: z.string().optional(),
    razorpaySignature: z.string().optional(),
  }),
  query: empty,
});

export const offlinePaymentSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    method: z.enum(["cash", "upi", "bank"]).optional(),
    amount: z.number().positive().optional(),
  }),
  query: empty,
});

const lineItemSchema = z.object({
  goatId: objectIdSchema.optional().nullable(),
  goatName: z.string().optional(),
  packageName: z.string().optional(),
  amount: z.number().nonnegative(),
});

export const updateInvoiceSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      lineItems: z.array(lineItemSchema).min(1).optional(),
      total: z.number().nonnegative().optional(),
      dueDate: z
        .string()
        .datetime()
        .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
        .optional(),
    })
    .refine((b) => Object.keys(b).length > 0, {
      message: "Provide at least one field to update",
    }),
  query: empty,
});
