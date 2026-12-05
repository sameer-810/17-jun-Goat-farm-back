import { z } from "zod";
import { emailSchema } from "../../utils/validationPrimitives.js";
import { ROLES } from "../../config/roles.js";

const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .max(128);

const empty = z.object({});

export const registerSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(2),
    lastName: z.string().trim().optional(),
    email: emailSchema(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{7,14}$/, "Invalid phone number")
      .optional(),
    password: passwordSchema,
    // Public self-registration is CLIENT-only. Owners/Managers/Workers/Vets are
    // created by an Owner/Manager via the admin user endpoint. (Even if a role
    // is sent, register() forces client — defense in depth.)
    role: z.literal(ROLES.CLIENT).optional(),
    language: z.enum(["en", "hi"]).optional(),
    // "Start a new farm": the new farm's name (the person becomes its owner).
    farmName: z.string().trim().min(2).max(80).optional(),
    // "Join a farm": the code the farm shared (the person becomes a client).
    joinCode: z.string().trim().min(4).max(12).optional(),
  }),
  query: empty,
  params: empty,
});

export const loginSchema = z.object({
  body: z.object({
    email: emailSchema(),
    password: z.string().min(1),
  }),
  query: empty,
  params: empty,
});

export const refreshTokenSchema = z.object({
  body: z.object({ refreshToken: z.string().min(10) }),
  query: empty,
  params: empty,
});

export const logoutSchema = z.object({
  body: z.object({ refreshToken: z.string().optional() }),
  query: empty,
  params: empty,
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email: emailSchema() }),
  query: empty,
  params: empty,
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(6),
    password: passwordSchema,
  }),
  query: empty,
  params: empty,
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(1),
    email: emailSchema().optional(),
  }),
  query: empty,
  params: empty,
});

export const resendVerificationSchema = z.object({
  body: z.object({ email: emailSchema() }),
  query: empty,
  params: empty,
});

export const requestOtpSchema = z.object({
  body: z.object({ email: emailSchema() }),
  query: empty,
  params: empty,
});

export const verifyOtpSchema = z.object({
  body: z.object({
    email: emailSchema(),
    otp: z.string().length(6),
  }),
  query: empty,
  params: empty,
});
