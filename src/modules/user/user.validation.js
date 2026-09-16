import { z } from "zod";
import {
  emailSchema,
  pageSchema,
  limitSchema,
  objectIdSchema,
} from "../../utils/validationPrimitives.js";
import { ROLE_VALUES, PERMISSIONS } from "../../config/roles.js";

const empty = z.object({});
const permissionEnum = z.enum(Object.values(PERMISSIONS));

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(2).optional(),
    lastName: z.string().trim().optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{7,14}$/, "Invalid phone number")
      .optional(),
    avatar: z.string().optional(),
    language: z.enum(["en", "hi"]).optional(),
  }),
  query: empty,
  params: empty,
});

export const deleteMeSchema = z.object({
  body: z.object({
    password: z.string().min(1),
  }),
  query: empty,
  params: empty,
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(6).max(128),
  }),
  query: empty,
  params: empty,
});

export const listUsersSchema = z.object({
  query: z.object({
    page: pageSchema,
    limit: limitSchema,
    role: z.enum(ROLE_VALUES).optional(),
    search: z.string().trim().optional(),
  }),
  body: empty,
  params: empty,
});

export const createUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(2),
    lastName: z.string().trim().optional(),
    email: emailSchema(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{7,14}$/, "Invalid phone number")
      .optional(),
    password: z.string().min(6).max(128),
    role: z.enum(ROLE_VALUES),
    permissions: z.array(permissionEnum).optional(),
    deniedPermissions: z.array(permissionEnum).optional(),
    clientId: objectIdSchema.optional(),
    staffId: objectIdSchema.optional(),
  }),
  query: empty,
  params: empty,
});

export const userIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: empty,
  body: empty,
});

export const setActiveSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({ isActive: z.boolean() }),
  query: empty,
});

export const updateRoleSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    role: z.enum(ROLE_VALUES).optional(),
    permissions: z.array(permissionEnum).optional(),
    deniedPermissions: z.array(permissionEnum).optional(),
  }),
  query: empty,
});
