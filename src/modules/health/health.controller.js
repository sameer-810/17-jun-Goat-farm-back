import { healthService } from "./health.service.js";
import { toHealthDto, toHealthListDto } from "./health.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const healthController = {
  create: asyncHandler(async (req, res) => {
    const record = await healthService.createRecord(
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "health.create",
      entityType: "HealthRecord",
      entityId: record._id,
      description: `${record.type}: ${record.title}`,
    });
    sendSuccess(res, { statusCode: 201, data: toHealthDto(record) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await healthService.list(req.validated.query, req.user);
    sendSuccess(res, {
      data: toHealthListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  timeline: asyncHandler(async (req, res) => {
    const items = await healthService.timelineForGoat(
      req.validated.params.goatId,
      req.user,
    );
    sendSuccess(res, { data: toHealthListDto(items) });
  }),

  getById: asyncHandler(async (req, res) => {
    const record = await healthService.getById(
      req.validated.params.id,
      req.user,
    );
    sendSuccess(res, { data: toHealthDto(record) });
  }),

  complete: asyncHandler(async (req, res) => {
    const record = await healthService.completeScheduled(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "health.complete",
      entityType: "HealthRecord",
      entityId: record._id,
    });
    sendSuccess(res, { data: toHealthDto(record) });
  }),

  cancel: asyncHandler(async (req, res) => {
    const record = await healthService.cancel(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "health.cancel",
      entityType: "HealthRecord",
      entityId: record._id,
    });
    sendSuccess(res, { data: toHealthDto(record) });
  }),

  reopen: asyncHandler(async (req, res) => {
    const record = await healthService.reopen(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "health.reopen",
      entityType: "HealthRecord",
      entityId: record._id,
    });
    sendSuccess(res, { data: toHealthDto(record) });
  }),

  update: asyncHandler(async (req, res) => {
    const record = await healthService.update(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toHealthDto(record) });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await healthService.remove(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),

  schedule: asyncHandler(async (req, res) => {
    const items = await healthService.schedule(req.validated.query, req.user);
    sendSuccess(res, { data: toHealthListDto(items) });
  }),

  alerts: asyncHandler(async (req, res) => {
    const data = await healthService.alerts(req.user);
    sendSuccess(res, {
      data: {
        sickCount: data.sickCount,
        overdueCount: data.overdueCount,
        dueSoonCount: data.dueSoonCount,
        sick: data.sick.map((g) => ({
          id: String(g._id),
          goatId: g.goatId,
          name: g.name,
          photo: g.photo,
          healthStatus: g.healthStatus,
        })),
        overdue: toHealthListDto(data.overdue),
        dueSoon: toHealthListDto(data.dueSoon),
      },
    });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await healthService.stats(req.user);
    sendSuccess(res, { data });
  }),

  runReminders: asyncHandler(async (req, res) => {
    const data = await healthService.runReminders();
    activityLogService.record(req, {
      action: "health.run_reminders",
      description: `Reminded ${data.reminded}, overdue ${data.flippedToOverdue}`,
    });
    sendSuccess(res, { data });
  }),
};

export { healthController };
