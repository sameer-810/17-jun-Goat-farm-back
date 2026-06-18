import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const searchSchema = z.string().trim().optional();

const pageSchema = z
  .string()
  .optional()
  .transform((v) => Number(v || 1))
  .pipe(z.number().int().min(1));

const limitSchema = z
  .string()
  .optional()
  .transform((v) => Number(v || 20))
  .pipe(z.number().int().min(1).max(200));

const sortDirSchema = z.enum(["asc", "desc"]).optional().default("desc");

const booleanQuerySchema = z
  .union([z.string(), z.boolean()])
  .optional()
  .transform((v) => {
    if (typeof v === "boolean") return v;
    if (v === undefined) return undefined;
    if (v === "true") return true;
    if (v === "false") return false;
    return undefined;
  });

const emptyObjectPassthroughSchema = z.object({}).passthrough();

function emailSchema(message = "Invalid email") {
  return z.string().trim().toLowerCase().email(message);
}

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{1,14}$/, "Invalid phone number")
  .optional()
  .or(z.literal("").transform(() => undefined));

const dateSchema = z
  .string()
  .datetime({ message: "Invalid ISO date" })
  .or(
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  );

const languageSchema = z.enum(["en", "hi"]).optional().default("en");

export {
  objectIdSchema,
  searchSchema,
  pageSchema,
  limitSchema,
  sortDirSchema,
  booleanQuerySchema,
  emptyObjectPassthroughSchema,
  emailSchema,
  phoneSchema,
  dateSchema,
  languageSchema,
};
