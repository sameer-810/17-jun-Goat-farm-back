import { staffService } from "./staff.service.js";
import {
  toStaffDto,
  toStaffListDto,
  toStaffProfileDto,
  toAttendanceDto,
  toSalaryDto,
} from "./staff.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const staffController = {
  create: asyncHandler(async (req, res) => {
    const staff = await staffService.create(req.validated.body);
    activityLogService.record(req, {
      action: "staff.create",
      entityType: "Staff",
      entityId: staff._id,
      description: staff.name,
    });
    sendSuccess(res, { statusCode: 201, data: toStaffDto(staff) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await staffService.list(req.validated.query);
    sendSuccess(res, {
      data: toStaffListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  profile: asyncHandler(async (req, res) => {
    const data = await staffService.getProfile(req.validated.params.id);
    sendSuccess(res, { data: toStaffProfileDto(data) });
  }),

  update: asyncHandler(async (req, res) => {
    const staff = await staffService.update(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toStaffDto(staff) });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await staffService.remove(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),

  markAttendance: asyncHandler(async (req, res) => {
    const att = await staffService.markAttendance(
      req.validated.params.id,
      req.validated.body,
      req.user.id,
    );
    sendSuccess(res, { data: toAttendanceDto(att) });
  }),

  attendance: asyncHandler(async (req, res) => {
    const items = await staffService.attendance(
      req.validated.params.id,
      req.validated.query,
    );
    sendSuccess(res, { data: items.map(toAttendanceDto) });
  }),

  recordSalary: asyncHandler(async (req, res) => {
    const sal = await staffService.recordSalary(
      req.validated.params.id,
      req.validated.body,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "staff.salary",
      entityType: "Staff",
      entityId: req.validated.params.id,
      description: `Salary ${sal.month}: ₹${sal.amount}`,
    });
    sendSuccess(res, { data: toSalaryDto(sal) });
  }),

  voidSalary: asyncHandler(async (req, res) => {
    const sal = await staffService.voidSalary(
      req.validated.params.id,
      req.validated.body.month,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "staff.salary.void",
      entityType: "Staff",
      entityId: req.validated.params.id,
      description: `Salary void ${req.validated.body.month}`,
    });
    sendSuccess(res, { data: toSalaryDto(sal) });
  }),

  salary: asyncHandler(async (req, res) => {
    const items = await staffService.salary(req.validated.params.id);
    sendSuccess(res, { data: items.map(toSalaryDto) });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await staffService.stats();
    sendSuccess(res, { data });
  }),
};

export { staffController };
