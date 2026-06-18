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
    // Self-registration only allows client/owner bootstrap; staff are created
    // by an Owner/Manager. Default to client.
    role: z.enum([ROLES.CLIENT, ROLES.OWNER]).optional(),
    language: z.enum(["en", "hi"]).optional(),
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
