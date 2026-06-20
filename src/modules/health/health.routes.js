import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { healthController } from "./health.controller.js";
import {
  createRecordSchema,
  completeScheduledSchema,
  cancelRecordSchema,
  reopenRecordSchema,
  updateRecordSchema,
  listRecordsSchema,
  scheduleQuerySchema,
  goatIdParamSchema,
  recordIdParamSchema,
} from "./health.validation.js";

const router = express.Router();

const READ = requirePermission(
  PERMISSIONS.VIEW_GOATS,
  PERMISSIONS.VIEW_OWN_PORTAL,
);
const WRITE = requirePermission(PERMISSIONS.MANAGE_HEALTH);

router.use(authenticate);

// Reads — staff see all, clients scoped to their own goats in the service.
router.get(
  "/records",
  READ,
  validateRequest(listRecordsSchema),
  healthController.list,
);
router.get(
  "/schedule",
  READ,
  validateRequest(scheduleQuerySchema),
  healthController.schedule,
);
router.get("/alerts", READ, healthController.alerts);
router.get("/stats", READ, healthController.stats);
router.get(
  "/goat/:goatId/timeline",
  READ,
  validateRequest(goatIdParamSchema),
  healthController.timeline,
);
router.get(
  "/records/:id",
  READ,
  validateRequest(recordIdParamSchema),
  healthController.getById,
);

// Writes — MANAGE_HEALTH (owner, manager, vet).
router.post(
  "/records",
  WRITE,
  validateRequest(createRecordSchema),
  healthController.create,
);
router.post(
  "/records/:id/complete",
  WRITE,
  validateRequest(completeScheduledSchema),
  healthController.complete,
);
router.post(
  "/records/:id/cancel",
  WRITE,
  validateRequest(cancelRecordSchema),
  healthController.cancel,
);
router.post(
  "/records/:id/reopen",
  WRITE,
  validateRequest(reopenRecordSchema),
  healthController.reopen,
);
router.patch(
  "/records/:id",
  WRITE,
  validateRequest(updateRecordSchema),
  healthController.update,
);
router.delete(
  "/records/:id",
  WRITE,
  validateRequest(recordIdParamSchema),
  healthController.remove,
);

// Reminder pass — owner/manager (also runs on a daily cron).
router.post(
  "/run-reminders",
  requirePermission(PERMISSIONS.MANAGE_HEALTH),
  healthController.runReminders,
);

export default router;
