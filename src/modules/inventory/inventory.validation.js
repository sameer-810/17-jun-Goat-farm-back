import { z } from "zod";
import {
  objectIdSchema,
  pageSchema,
  limitSchema,
  booleanQuerySchema,
} from "../../utils/validationPrimitives.js";
import { INVENTORY_CATEGORIES } from "./inventory.model.js";

const empty = z.object({});
const categoryEnum = z.enum(INVENTORY_CATEGORIES);

export const createItemSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2),
    category: categoryEnum.optional(),
    unit: z.string().trim().optional(),
    openingStock: z.number().min(0).optional(),
    minStock: z.number().min(0).optional(),
    costPerUnit: z.number().min(0).optional(),
    supplier: z.string().optional(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});

export const updateItemSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(2).optional(),
    category: categoryEnum.optional(),
    unit: z.string().trim().optional(),
    minStock: z.number().min(0).optional(),
    costPerUnit: z.number().min(0).optional(),
    supplier: z.string().optional(),
    notes: z.string().optional(),
  }),
  query: empty,
});

export const listItemsSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    category: categoryEnum.optional(),
    search: z.string().trim().optional(),
    lowStockOnly: booleanQuerySchema,
  }),
  body: empty,
  params: empty,
});

export const itemIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const reverseMovementSchema = z.object({
  params: z.object({ movementId: objectIdSchema }),
  query: empty,
  body: empty,
});

export const movementSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    type: z.enum(["in", "out", "adjust"]),
    quantity: z.number().positive(),
    reason: z.string().optional(),
    relatedGoat: objectIdSchema.optional().nullable(),
  }),
  query: empty,
});
