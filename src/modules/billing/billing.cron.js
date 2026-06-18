import cron from "node-cron";
import { billingService } from "./billing.service.js";
import { logger } from "../../config/logger.js";

/**
 * Billing automation:
 *  - 1st of each month 06:00 → generate that month's Ad Pali invoices.
 *  - Daily 07:00 → flip due → overdue.
 * (WhatsApp/email reminders dispatch in Phase 8.)
 */
export function startBillingCron() {
  cron.schedule("0 6 1 * *", async () => {
    try {
      const result = await billingService.generateForPeriod();
      logger.info(result, "Monthly invoices generated");
    } catch (err) {
      logger.error({ err }, "Invoice generation cron failed");
    }
  });

  cron.schedule("0 7 * * *", async () => {
    try {
      const r = await billingService.runReminders();
      logger.info(r, "Invoice overdue sweep complete");
    } catch (err) {
      logger.error({ err }, "Invoice overdue cron failed");
    }
  });

  logger.info(
    "Billing cron scheduled (generate 1st 06:00, overdue daily 07:00)",
  );
}
