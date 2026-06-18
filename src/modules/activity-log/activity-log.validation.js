import { z } from "zod";
import {
  pageSchema,
  limitSchema,
  objectIdSchema,
} from "../../utils/validationPrimitives.js";

export const listActivityLogsSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    userId: objectIdSchema.optional(),
    action: z.string().trim().optional(),
  }),
  body: z.object({}),
  params: z.object({}),
});
