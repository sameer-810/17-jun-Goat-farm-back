import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.SMTP_USER || !env.SMTP_PASS) return null;

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

/**
 * Sends an email. When SMTP is not configured (dev), it logs the message
 * instead of failing — keeps auth flows working without a mail account.
 */
async function sendEmail({ to, subject, html, text }) {
  const tx = getTransporter();
  if (!tx) {
    logger.info(
      { to, subject, text },
      "[email:dev] SMTP not configured — logging email",
    );
    return { dev: true };
  }
  return tx.sendMail({ from: env.EMAIL_FROM, to, subject, html, text });
}

function welcomeEmail({ name }) {
  return {
    subject: "Welcome to Goat Farm Manager",
    text: `Hi ${name}, your account is ready.`,
    html: `<p>Hi ${name},</p><p>Welcome to <b>Goat Farm Manager</b>. Your account is ready.</p>`,
  };
}

function emailVerificationEmail({ name, verificationToken }) {
  return {
    subject: "Verify your email",
    text: `Hi ${name}, your verification code is ${verificationToken}.`,
    html: `<p>Hi ${name},</p><p>Your verification code is <b>${verificationToken}</b>.</p>`,
  };
}

function passwordResetEmail({ name, resetToken }) {
  return {
    subject: "Reset your password",
    text: `Hi ${name}, use this token to reset your password: ${resetToken}`,
    html: `<p>Hi ${name},</p><p>Use this token to reset your password: <b>${resetToken}</b></p>`,
  };
}

export { sendEmail, welcomeEmail, emailVerificationEmail, passwordResetEmail };
