import { ActivityLogModel } from "./activity-log.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class ActivityLogRepository {
  async create(data) {
    return await ActivityLogModel.create(data);
  }

  async list({ page, limit, userId, action }) {
    const query = {};
    if (userId) query.userId = userId;
    if (action) query.action = { $regex: action, $options: "i" };
    return await runPagedQuery({
      model: ActivityLogModel,
      query,
      page,
      limit,
      sortBy: "createdAt",
      sortDir: "desc",
      populate: { path: "userId", select: "firstName lastName email role" },
    });
  }

  /** Strips network identifiers from a deleted user's audit entries. */
  async anonymiseUser(userId) {
    return await ActivityLogModel.updateMany(
      { userId },
      { $set: { ipAddress: "", userAgent: "" } },
    );
  }
}

export const activityLogRepository = new ActivityLogRepository();
