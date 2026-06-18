import { NotificationModel } from "./notification.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class NotificationRepository {
  create(data) {
    return NotificationModel.create(data);
  }

  list({ page, limit, userId, unreadOnly }) {
    const query = { userId };
    if (unreadOnly) query.isRead = false;
    return runPagedQuery({
      model: NotificationModel,
      query,
      page,
      limit,
      sortBy: "createdAt",
      sortDir: "desc",
    });
  }

  unreadCount(userId) {
    return NotificationModel.countDocuments({ userId, isRead: false });
  }

  markRead(id, userId) {
    return NotificationModel.findOneAndUpdate(
      { _id: id, userId },
      { isRead: true, readAt: new Date() },
      { new: true },
    );
  }

  markAllRead(userId) {
    return NotificationModel.updateMany(
      { userId, isRead: false },
      { isRead: true, readAt: new Date() },
    );
  }

  remove(id, userId) {
    return NotificationModel.findOneAndDelete({ _id: id, userId });
  }
}

export const notificationRepository = new NotificationRepository();
