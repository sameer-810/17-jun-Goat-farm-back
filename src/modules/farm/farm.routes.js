import express from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";
import { activityLogService } from "../activity-log/activity-log.service.js";
import { farmService, toFarmDto } from "./farm.service.js";

const router = express.Router();
router.use(authenticate);

const empty = z.object({});
const renameSchema = z.object({
  body: z.object({ name: z.string().trim().min(2).max(80) }),
  query: empty,
  params: empty,
});

/** The signed-in user's farm. Owners and managers also get the join code. */
router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const farm = await farmService.getById(req.user.farmId);
    if (!farm) throw new AppError("Farm not found", 404);
    sendSuccess(res, { data: toFarmDto(farm, req.user.role) });
  }),
);

router.patch(
  "/me",
  authorizeRoles(ROLES.OWNER),
  validateRequest(renameSchema),
  asyncHandler(async (req, res) => {
    const farm = await farmService.rename(
      req.user.farmId,
      req.validated.body.name,
    );
    activityLogService.record(req, {
      action: "farm.rename",
      entityType: "Farm",
      entityId: farm._id,
      description: `Renamed farm to ${farm.name}`,
    });
    sendSuccess(res, { data: toFarmDto(farm, req.user.role) });
  }),
);

/** Owner: issue a new join code (the old one stops working). */
router.post(
  "/me/join-code",
  authorizeRoles(ROLES.OWNER),
  asyncHandler(async (req, res) => {
    const farm = await farmService.regenerateJoinCode(req.user.farmId);
    activityLogService.record(req, {
      action: "farm.join_code",
      entityType: "Farm",
      entityId: farm._id,
      description: "Issued a new join code",
    });
    sendSuccess(res, { data: toFarmDto(farm, req.user.role) });
  }),
);

export default router;
