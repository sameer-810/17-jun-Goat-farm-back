import cron from "node-cron";
import { billingService } from "./billing.service.js";
import { logger } from "../../config/logger.js";
import { forEachFarm } from "../farm/forEachFarm.js";

/**
 * Billing automation, run once per farm:
 *  - 1st of each month 06:00 → generate that month's Ad Pali invoices.
 *  - Daily 07:00 → flip due → overdue.
 * (WhatsApp/email reminders dispatch in Phase 8.)
 */
export function startBillingCron() {
  cron.schedule("0 6 1 * *", async () => {
    try {
      const results = await forEachFarm("Invoice generation", () =>
        billingService.generateForPeriod(),
      );
      for (const [farmId, result] of Object.entries(results)) {
        logger.info({ farmId, ...result }, "Monthly invoices generated");
      }
    } catch (err) {
      logger.error({ err }, "Invoice generation cron failed");
    }
  });

  cron.schedule("0 7 * * *", async () => {
    try {
      const results = await forEachFarm("Invoice overdue sweep", () =>
        billingService.runReminders(),
      );
      for (const [farmId, result] of Object.entries(results)) {
        logger.info({ farmId, ...result }, "Invoice overdue sweep complete");
      }
    } catch (err) {
      logger.error({ err }, "Invoice overdue cron failed");
    }
  });

  logger.info(
    "Billing cron scheduled (generate 1st 06:00, overdue daily 07:00)",
  );
}
