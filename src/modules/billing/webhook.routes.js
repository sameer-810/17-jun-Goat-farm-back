import express from "express";
import { billingService } from "./billing.service.js";
import { verifyWebhookSignature } from "./razorpay.service.js";
import { logger } from "../../config/logger.js";

const router = express.Router();

/**
 * Razorpay webhook. Mounted with a raw body parser (see app.js) so the
 * signature can be verified against the exact payload bytes.
 */
router.post("/razorpay", async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const raw =
      req.body instanceof Buffer
        ? req.body.toString("utf8")
        : JSON.stringify(req.body);
    if (!verifyWebhookSignature(raw, signature)) {
      return res
        .status(400)
        .json({ success: false, error: { message: "Invalid signature" } });
    }
    const event =
      typeof req.body === "object" && !(req.body instanceof Buffer)
        ? req.body
        : JSON.parse(raw);
    if (event?.event === "payment.captured" || event?.event === "order.paid") {
      await billingService.handleWebhook(event);
    }
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, "Razorpay webhook error");
    res.status(200).json({ success: true }); // ack to avoid retries storm
  }
});

export default router;
