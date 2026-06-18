import crypto from "crypto";
import Razorpay from "razorpay";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

let client = null;
function getClient() {
  if (client) return client;
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null;
  client = new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
  return client;
}

export const isRazorpayConfigured = () =>
  Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/**
 * Creates a Razorpay order for an invoice (amount in paise). When keys are
 * not configured (dev), returns a stub so the payment flow stays testable.
 */
export async function createOrder({ amountRupees, receipt }) {
  const rp = getClient();
  if (!rp) {
    return {
      devMode: true,
      orderId: `dev_order_${receipt}_${Math.floor(amountRupees)}`,
      amount: Math.round(amountRupees * 100),
      currency: "INR",
      keyId: "",
    };
  }
  const order = await rp.orders.create({
    amount: Math.round(amountRupees * 100),
    currency: "INR",
    receipt,
  });
  return {
    devMode: false,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: env.RAZORPAY_KEY_ID,
  };
}

/** Verifies the checkout signature returned by Razorpay Checkout. */
export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!isRazorpayConfigured()) return true; // dev mode accepts
  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return expected === signature;
}

/** Verifies a Razorpay webhook payload signature. */
export function verifyWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    logger.warn(
      "Razorpay webhook secret not set — skipping verification (dev)",
    );
    return true;
  }
  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
  return expected === signature;
}
