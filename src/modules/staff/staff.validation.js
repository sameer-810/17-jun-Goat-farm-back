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
const monthLike = z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM");
const notFutureMonth = monthLike.refine(
  (m) => m <= new Date().toISOString().slice(0, 7),
  "month cannot be in the future",
);
const dayLike = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const designationEnum = z.enum(["worker", "vet", "helper", "manager", "guard"]);

export const createStaffSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2),
    designation: designationEnum.optional(),
    phone: z.string().trim().optional(),
    photo: z.string().optional(),
    userId: objectIdSchema.optional().nullable(),
    joinDate: dateLike.optional(),
    salaryAmount: z.number().min(0).optional(),
    salaryCycle: z.enum(["monthly", "weekly", "daily"]).optional(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});

export const updateStaffSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(2).optional(),
    designation: designationEnum.optional(),
    phone: z.string().trim().optional(),
    photo: z.string().optional(),
    salaryAmount: z.number().min(0).optional(),
    salaryCycle: z.enum(["monthly", "weekly", "daily"]).optional(),
    status: z.enum(["active", "inactive"]).optional(),
    notes: z.string().optional(),
  }),
  query: empty,
});

export const listStaffSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    status: z.enum(["active", "inactive"]).optional(),
    search: z.string().trim().optional(),
  }),
  body: empty,
  params: empty,
});

export const staffIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const markAttendanceSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    date: dayLike.optional(),
    status: z.enum(["present", "absent", "half_day", "leave"]),
    note: z.string().optional(),
  }),
  query: empty,
});

export const attendanceQuerySchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: z.object({ from: dayLike.optional(), to: dayLike.optional() }),
  body: empty,
});

export const recordSalarySchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    month: notFutureMonth.optional(),
    amount: z.number().min(0).optional(),
    status: z.enum(["pending", "paid"]).optional(),
    paidDate: dateLike.optional(),
    note: z.string().optional(),
  }),
  query: empty,
});

export const voidSalarySchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({ month: notFutureMonth }),
  query: empty,
});
