import { userService } from "./user.service.js";
import { toUserDto, toUserListDto } from "./user.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const userController = {
  getMe: asyncHandler(async (req, res) => {
    const user = await userService.getById(req.user.id);
    sendSuccess(res, { data: toUserDto(user) });
  }),

  updateMe: asyncHandler(async (req, res) => {
    const user = await userService.updateProfile(
      req.user.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toUserDto(user) });
  }),

  changePassword: asyncHandler(async (req, res) => {
    const result = await userService.changePassword(
      req.user.id,
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "user.change_password",
      entityType: "User",
      entityId: req.user.id,
    });
    sendSuccess(res, { data: result });
  }),

  deleteMe: asyncHandler(async (req, res) => {
    const result = await userService.deleteMe(req.user.id, req.validated.body);
    activityLogService.record(req, {
      action: "user.delete_self",
      entityType: "User",
      entityId: req.user.id,
      description: `${req.user.role} deleted their own account`,
    });
    sendSuccess(res, { data: result });
  }),

  list: asyncHandler(async (req, res) => {
    const { page, limit, role, search } = req.validated.query;
    const result = await userService.list({ page, limit, role, search });
    sendSuccess(res, {
      data: toUserListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const user = await userService.getById(req.validated.params.id);
    sendSuccess(res, { data: toUserDto(user) });
  }),

  create: asyncHandler(async (req, res) => {
    const user = await userService.adminCreateUser(
      req.user,
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "user.create",
      entityType: "User",
      entityId: user._id,
      description: `Created ${user.role} ${user.email}`,
    });
    sendSuccess(res, { statusCode: 201, data: toUserDto(user) });
  }),

  setActive: asyncHandler(async (req, res) => {
    const user = await userService.setActive(
      req.user.role,
      req.validated.params.id,
      req.validated.body.isActive,
    );
    activityLogService.record(req, {
      action: "user.set_active",
      entityType: "User",
      entityId: user._id,
      description: `Set active=${req.validated.body.isActive}`,
    });
    sendSuccess(res, { data: toUserDto(user) });
  }),

  updateRole: asyncHandler(async (req, res) => {
    const user = await userService.updateRoleAndPermissions(
      req.validated.params.id,
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "user.update_role",
      entityType: "User",
      entityId: user._id,
      description: `Updated role/permissions`,
      metadata: req.validated.body,
    });
    sendSuccess(res, { data: toUserDto(user) });
  }),
};

export { userController };
