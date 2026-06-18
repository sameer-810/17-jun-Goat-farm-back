import { notificationRepository } from "./notification.repository.js";
import { userRepository } from "../user/user.repository.js";
import { sendEmail } from "../../utils/emailService.js";
import { sendWhatsApp } from "../../utils/whatsappService.js";
import { logger } from "../../config/logger.js";

class NotificationService {
  /**
   * Central dispatcher. Always stores an in-app notification, and fans out to
   * email / WhatsApp when those channels are requested (and configured).
   * Never throws into the caller — a delivery failure must not break the
   * triggering action.
   */
  async send({
    userId,
    type,
    title,
    message,
    data = {},
    channels = ["in_app"],
    priority = "normal",
  }) {
    try {
      const notif = await notificationRepository.create({
        userId,
        type,
        title,
        message,
        data,
        channels,
        priority,
      });

      if (channels.includes("email") || channels.includes("whatsapp")) {
        const user = await userRepository.findById(userId);
        if (user) {
          if (channels.includes("email") && user.email) {
            sendEmail({
              to: user.email,
              subject: title,
              text: message,
              html: `<p>${message}</p>`,
            }).catch(() => {});
          }
          if (channels.includes("whatsapp") && user.phone) {
            sendWhatsApp({
              to: user.phone,
              message: `${title}\n${message}`,
            }).catch(() => {});
          }
        }
      }
      return notif;
    } catch (err) {
      logger.warn({ err }, "Notification send failed");
      return null;
    }
  }

  /** Fan a notification out to all owners + managers (e.g. low-stock alerts). */
  async notifyAdmins(payload) {
    const ids = await userRepository.adminIds();
    await Promise.all(ids.map((id) => this.send({ ...payload, userId: id })));
    return ids.length;
  }

  async list(userId, params) {
    return await notificationRepository.list({ ...params, userId });
  }
  async unreadCount(userId) {
    return await notificationRepository.unreadCount(userId);
  }
  async markRead(id, userId) {
    return await notificationRepository.markRead(id, userId);
  }
  async markAllRead(userId) {
    await notificationRepository.markAllRead(userId);
    return { message: "All marked read" };
  }
  async remove(id, userId) {
    await notificationRepository.remove(id, userId);
    return { message: "Removed" };
  }
}

export const notificationService = new NotificationService();
