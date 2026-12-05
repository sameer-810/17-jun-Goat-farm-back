import { FarmModel } from "./farm.model.js";
import { runWithFarm } from "../../config/tenantContext.js";
import { logger } from "../../config/logger.js";

/**
 * Runs `fn` once per farm, each run inside that farm's context, so scheduled
 * jobs (monthly bills, health reminders) only ever touch one farm at a time.
 * One farm failing doesn't stop the others. Returns `{ farmId: result }`.
 */
export async function forEachFarm(jobName, fn) {
  const farms = await FarmModel.find({ isDeleted: false }, { _id: 1 }).lean();
  const results = {};
  for (const farm of farms) {
    try {
      results[String(farm._id)] = await runWithFarm(farm._id, () => fn(farm));
    } catch (err) {
      logger.error({ err, farmId: String(farm._id) }, `${jobName} failed for farm`);
    }
  }
  return results;
}
