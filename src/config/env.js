import dotenv from "dotenv";

dotenv.config();

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var: ${name}`);
  return v;
}

function optional(name, fallback) {
  return process.env[name] || fallback;
}

const nodeEnv = process.env.NODE_ENV || "development";
const corsOrigin = process.env.CORS_ORIGIN || "";

if (nodeEnv === "production" && !corsOrigin) {
  throw new Error("Missing env var: CORS_ORIGIN (required in production)");
}

const env = Object.freeze({
  NODE_ENV: nodeEnv,
  PORT: Number(process.env.PORT || 5001),
  MONGODB_URI: required("MONGODB_URI"),
  CORS_ORIGIN: corsOrigin,

  // JWT
  JWT_ACCESS_SECRET: required("JWT_ACCESS_SECRET"),
  JWT_REFRESH_SECRET: required("JWT_REFRESH_SECRET"),
  JWT_ACCESS_EXPIRES_IN: optional("JWT_ACCESS_EXPIRES_IN", "15m"),
  JWT_REFRESH_EXPIRES_IN: optional("JWT_REFRESH_EXPIRES_IN", "7d"),

  // Razorpay (Ad Pali billing + client payments)
  RAZORPAY_KEY_ID: optional("RAZORPAY_KEY_ID", ""),
  RAZORPAY_KEY_SECRET: optional("RAZORPAY_KEY_SECRET", ""),
  RAZORPAY_WEBHOOK_SECRET: optional("RAZORPAY_WEBHOOK_SECRET", ""),

  // WhatsApp Business API (client-provided)
  WHATSAPP_API_URL: optional("WHATSAPP_API_URL", ""),
  WHATSAPP_API_TOKEN: optional("WHATSAPP_API_TOKEN", ""),
  WHATSAPP_PHONE_NUMBER_ID: optional("WHATSAPP_PHONE_NUMBER_ID", ""),

  // Email
  SMTP_HOST: optional("SMTP_HOST", "smtp.gmail.com"),
  SMTP_PORT: Number(optional("SMTP_PORT", "587")),
  SMTP_USER: optional("SMTP_USER", ""),
  SMTP_PASS: optional("SMTP_PASS", ""),
  EMAIL_FROM: optional("EMAIL_FROM", "noreply@goatfarm.app"),

  // Name given to the first farm when an existing single-farm database is
  // migrated to farms (see modules/farm/farm.migration.js).
  DEFAULT_FARM_NAME: optional("DEFAULT_FARM_NAME", "Rashtrafarm"),

  // App
  FRONTEND_URL: optional("FRONTEND_URL", "http://localhost:8081"),
  MAX_FILE_SIZE: Number(optional("MAX_FILE_SIZE", "10485760")),
  UPLOAD_DIR: optional("UPLOAD_DIR", "uploads"),
});

export { env };
