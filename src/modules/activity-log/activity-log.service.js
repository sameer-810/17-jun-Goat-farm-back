import { activityLogRepository } from "./activity-log.repository.js";
import { logger } from "../../config/logger.js";

class ActivityLogService {
  /**
   * Fire-and-forget audit logging. Never throws into the request path — a
   * logging failure must not break the user's action.
   *
   * @param {object} req  Express request (for actor + ip + user agent)
   * @param {object} entry { action, entityType, entityId, description, metadata }
   */
  record(req, entry) {
    const data = {
      userId: req?.user?.id || null,
      userRole: req?.user?.role || "",
      ipAddress: req?.clientIp || "",
      userAgent: req?.headers?.["user-agent"] || "",
      ...entry,
    };
    activityLogRepository
      .create(data)
      .catch((err) => logger.warn({ err }, "Failed to write activity log"));
  }

  async list(params) {
    return await activityLogRepository.list(params);
  }
}

export const activityLogService = new ActivityLogService();
