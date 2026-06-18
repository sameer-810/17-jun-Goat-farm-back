import { z } from "zod";
import {
  objectIdSchema,
  emailSchema,
} from "../../utils/validationPrimitives.js";

const empty = z.object({});
const docSchema = z.object({
  url: z.string().min(1),
  label: z.string().optional(),
});
const addressSchema = z.object({
  line: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
});

export const onboardClientSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(2),
    lastName: z.string().trim().optional(),
    email: emailSchema(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{7,14}$/, "Invalid phone")
      .optional(),
    password: z.string().min(6).max(128),
    kycType: z.enum(["aadhaar", "pan", "other"]).optional(),
    kycNumber: z.string().optional(),
    kycDocs: z.array(docSchema).optional(),
    agreementUrl: z.string().optional(),
    address: addressSchema.optional(),
    notes: z.string().optional(),
  }),
  query: empty,
  params: empty,
});

export const updateClientSchema = z.object({
  params: z.object({ userId: objectIdSchema }),
  body: z.object({
    kycType: z.enum(["aadhaar", "pan", "other"]).optional(),
    kycNumber: z.string().optional(),
    kycDocs: z.array(docSchema).optional(),
    agreementUrl: z.string().optional(),
    address: addressSchema.optional(),
    notes: z.string().optional(),
    status: z.enum(["active", "inactive"]).optional(),
  }),
  query: empty,
});

export const userIdParamSchema = z.object({
  params: z.object({ userId: objectIdSchema }),
  query: empty,
  body: empty,
});

export const assignGoatSchema = z.object({
  params: z.object({ userId: objectIdSchema }),
  body: z.object({ goatId: objectIdSchema, packageId: objectIdSchema }),
  query: empty,
});

export const unassignGoatSchema = z.object({
  params: z.object({ userId: objectIdSchema }),
  body: z.object({ goatId: objectIdSchema }),
  query: empty,
});
