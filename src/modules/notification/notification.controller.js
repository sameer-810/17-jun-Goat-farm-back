import { notificationService } from "./notification.service.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

function toNotificationDto(n) {
  return {
    id: String(n._id),
    type: n.type,
    title: n.title,
    message: n.message,
    data: n.data,
    priority: n.priority,
    isRead: n.isRead,
    createdAt: n.createdAt,
  };
}

const notificationController = {
  list: asyncHandler(async (req, res) => {
    const { page, limit, unreadOnly } = req.validated.query;
    const result = await notificationService.list(req.user.id, {
      page,
      limit,
      unreadOnly,
    });
    sendSuccess(res, {
      data: result.items.map(toNotificationDto),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  unreadCount: asyncHandler(async (req, res) => {
    const count = await notificationService.unreadCount(req.user.id);
    sendSuccess(res, { data: { count } });
  }),

  markRead: asyncHandler(async (req, res) => {
    const n = await notificationService.markRead(
      req.validated.params.id,
      req.user.id,
    );
    sendSuccess(res, { data: n ? toNotificationDto(n) : null });
  }),

  markAllRead: asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.user.id);
    sendSuccess(res, { data: result });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await notificationService.remove(
      req.validated.params.id,
      req.user.id,
    );
    sendSuccess(res, { data: result });
  }),
};

export { notificationController };
