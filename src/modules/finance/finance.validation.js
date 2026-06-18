import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
} from "../../utils/validationPrimitives.js";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "./finance.model.js";

const empty = z.object({});
const dateLike = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/));
const allCategories = [
  ...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]),
];

export const createTransactionSchema = z.object({
  body: z.object({
    type: z.enum(["income", "expense"]),
    category: z.enum(allCategories),
    amount: z.number().positive(),
    date: dateLike.optional(),
    description: z.string().optional(),
    paymentMethod: z.string().optional(),
    relatedGoat: objectIdSchema.optional().nullable(),
  }),
  query: empty,
  params: empty,
});

export const updateTransactionSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    category: z.enum(allCategories).optional(),
    amount: z.number().positive().optional(),
    date: dateLike.optional(),
    description: z.string().optional(),
    paymentMethod: z.string().optional(),
  }),
  query: empty,
});

export const listTransactionsSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    type: z.enum(["income", "expense"]).optional(),
    category: z.enum(allCategories).optional(),
    relatedGoat: objectIdSchema.optional(),
    from: dateLike.optional(),
    to: dateLike.optional(),
  }),
  body: empty,
  params: empty,
});

export const pnlQuerySchema = z.object({
  query: z.object({ from: dateLike.optional(), to: dateLike.optional() }),
  body: empty,
  params: empty,
});

export const txIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const goatIdParamSchema = z.object({
  params: z.object({ goatId: objectIdSchema }),
  query: empty,
  body: empty,
});
