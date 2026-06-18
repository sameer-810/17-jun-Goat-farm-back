import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { activityLogController } from "./activity-log.controller.js";
import { listActivityLogsSchema } from "./activity-log.validation.js";

const router = express.Router();

router.use(authenticate);

// Only users who can manage settings/users (Owner, and Managers with the
// permission) may read the audit trail.
router.get(
  "/",
  requirePermission(PERMISSIONS.MANAGE_SETTINGS, PERMISSIONS.MANAGE_USERS),
  validateRequest(listActivityLogsSchema),
  activityLogController.list,
);

export default router;
