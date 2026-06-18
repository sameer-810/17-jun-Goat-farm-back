import axios from "axios";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

export const isWhatsAppConfigured = () =>
  Boolean(
    env.WHATSAPP_API_URL &&
    env.WHATSAPP_API_TOKEN &&
    env.WHATSAPP_PHONE_NUMBER_ID,
  );

/**
 * Sends a WhatsApp text message via the client's approved Business API.
 * When not configured (dev), it logs instead of failing — keeps notification
 * flows working without a live WhatsApp account.
 */
export async function sendWhatsApp({ to, message }) {
  if (!isWhatsAppConfigured()) {
    logger.info(
      { to, message },
      "[whatsapp:dev] not configured — logging message",
    );
    return { dev: true };
  }
  if (!to) return { skipped: true };
  try {
    const url = `${env.WHATSAPP_API_URL}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    await axios.post(
      url,
      {
        messaging_product: "whatsapp",
        to: to.replace(/[^\d]/g, ""),
        type: "text",
        text: { body: message },
      },
      { headers: { Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}` } },
    );
    return { sent: true };
  } catch (err) {
    logger.warn({ err: err?.message }, "WhatsApp send failed");
    return { error: true };
  }
}
