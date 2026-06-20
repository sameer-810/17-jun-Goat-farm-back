import { taskService } from "./task.service.js";
import { toTaskDto, toTaskListDto } from "./task.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const taskController = {
  assign: asyncHandler(async (req, res) => {
    const task = await taskService.assign(req.validated.body, req.user.id);
    activityLogService.record(req, {
      action: "task.assign",
      entityType: "Task",
      entityId: task._id,
      description: task.title,
    });
    const full = await taskService.getById(task._id, req.user);
    sendSuccess(res, { statusCode: 201, data: toTaskDto(full) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await taskService.list(req.user, req.validated.query);
    sendSuccess(res, {
      data: toTaskListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const task = await taskService.getById(req.validated.params.id, req.user);
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  start: asyncHandler(async (req, res) => {
    const task = await taskService.start(req.validated.params.id, req.user);
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  complete: asyncHandler(async (req, res) => {
    const task = await taskService.complete(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "task.complete",
      entityType: "Task",
      entityId: task._id,
      description: `Submitted ${task.title}`,
    });
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  approve: asyncHandler(async (req, res) => {
    const task = await taskService.approve(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "task.approve",
      entityType: "Task",
      entityId: task._id,
    });
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  reject: asyncHandler(async (req, res) => {
    const task = await taskService.reject(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "task.reject",
      entityType: "Task",
      entityId: task._id,
      description: req.validated.body.reason,
    });
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  reopen: asyncHandler(async (req, res) => {
    const task = await taskService.reopen(req.validated.params.id);
    activityLogService.record(req, {
      action: "task.reopen",
      entityType: "Task",
      entityId: task._id,
    });
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  update: asyncHandler(async (req, res) => {
    const task = await taskService.update(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toTaskDto(task) });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await taskService.remove(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await taskService.stats(req.user);
    sendSuccess(res, { data });
  }),
};

export { taskController };
