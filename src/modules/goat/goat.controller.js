import { goatService } from "./goat.service.js";
import { toGoatDto, toGoatListDto } from "./goat.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const goatController = {
  register: asyncHandler(async (req, res) => {
    const goat = await goatService.register(req.validated.body, req.user.id);
    activityLogService.record(req, {
      action: "goat.register",
      entityType: "Goat",
      entityId: goat._id,
      description: `Registered goat ${goat.goatId}`,
    });
    sendSuccess(res, { statusCode: 201, data: toGoatDto(goat) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await goatService.list(req.validated.query, req.user);
    sendSuccess(res, {
      data: toGoatListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const goat = await goatService.getById(req.validated.params.id, req.user);
    sendSuccess(res, { data: toGoatDto(goat) });
  }),

  scan: asyncHandler(async (req, res) => {
    const goat = await goatService.getByQrToken(
      req.validated.params.qrToken,
      req.user,
    );
    activityLogService.record(req, {
      action: "goat.scan",
      entityType: "Goat",
      entityId: goat._id,
      description: `Scanned ${goat.goatId}`,
    });
    sendSuccess(res, { data: toGoatDto(goat) });
  }),

  update: asyncHandler(async (req, res) => {
    const goat = await goatService.update(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "goat.update",
      entityType: "Goat",
      entityId: goat._id,
    });
    sendSuccess(res, { data: toGoatDto(goat) });
  }),

  addWeight: asyncHandler(async (req, res) => {
    const goat = await goatService.addWeight(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "goat.add_weight",
      entityType: "Goat",
      entityId: goat._id,
      description: `Weight ${req.validated.body.weightKg}kg`,
    });
    sendSuccess(res, { data: toGoatDto(goat) });
  }),

  updateWeight: asyncHandler(async (req, res) => {
    const goat = await goatService.updateWeight(
      req.validated.params.id,
      req.validated.params.weightId,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "goat.update_weight",
      entityType: "Goat",
      entityId: goat._id,
      description: `Edited weight entry ${req.validated.params.weightId}`,
    });
    sendSuccess(res, { data: toGoatDto(goat) });
  }),

  removeWeight: asyncHandler(async (req, res) => {
    const goat = await goatService.removeWeight(
      req.validated.params.id,
      req.validated.params.weightId,
    );
    activityLogService.record(req, {
      action: "goat.remove_weight",
      entityType: "Goat",
      entityId: goat._id,
      description: `Removed weight entry ${req.validated.params.weightId}`,
    });
    sendSuccess(res, { data: toGoatDto(goat) });
  }),

  qr: asyncHandler(async (req, res) => {
    const data = await goatService.qrImage(req.validated.params.id, req.user);
    sendSuccess(res, { data });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await goatService.remove(req.validated.params.id);
    activityLogService.record(req, {
      action: "goat.remove",
      entityType: "Goat",
      entityId: req.validated.params.id,
    });
    sendSuccess(res, { data: result });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await goatService.stats(req.user);
    sendSuccess(res, { data });
  }),
};

export { goatController };
