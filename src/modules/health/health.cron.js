import cron from "node-cron";
import { healthService } from "./health.service.js";
import { logger } from "../../config/logger.js";
import { forEachFarm } from "../farm/forEachFarm.js";

/**
 * Daily health reminder job (08:00 server time): flips overdue
 * vaccination/deworming items and flags those due within 24h as reminded.
 * Runs once per farm. The WhatsApp/email dispatch hooks land in Phase 8 —
 * for now it marks the records and logs the batch.
 */
export function startHealthReminderCron() {
  cron.schedule("0 8 * * *", async () => {
    try {
      const results = await forEachFarm("Health reminder", () =>
        healthService.runReminders(24),
      );
      for (const [farmId, result] of Object.entries(results)) {
        logger.info(
          { farmId, reminded: result.reminded, overdue: result.flippedToOverdue },
          "Health reminder pass complete",
        );
      }
    } catch (err) {
      logger.error({ err }, "Health reminder cron failed");
    }
  });
  logger.info("Health reminder cron scheduled (daily 08:00)");
}
