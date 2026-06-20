import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { goatController } from "./goat.controller.js";
import {
  registerGoatSchema,
  updateGoatSchema,
  listGoatsSchema,
  goatIdParamSchema,
  qrTokenParamSchema,
  addWeightSchema,
  updateWeightSchema,
  weightIdParamSchema,
} from "./goat.validation.js";

const router = express.Router();

router.use(authenticate);

// Read access — anyone who can view goats (owner, manager, worker, vet) and
// clients (scoped to their own goats inside the service).
router.get(
  "/",
  requirePermission(PERMISSIONS.VIEW_GOATS, PERMISSIONS.VIEW_OWN_PORTAL),
  validateRequest(listGoatsSchema),
  goatController.list,
);

router.get(
  "/stats",
  requirePermission(PERMISSIONS.VIEW_GOATS, PERMISSIONS.VIEW_OWN_PORTAL),
  goatController.stats,
);

router.get(
  "/scan/:qrToken",
  requirePermission(PERMISSIONS.VIEW_GOATS, PERMISSIONS.VIEW_OWN_PORTAL),
  validateRequest(qrTokenParamSchema),
  goatController.scan,
);

router.get(
  "/:id",
  requirePermission(PERMISSIONS.VIEW_GOATS, PERMISSIONS.VIEW_OWN_PORTAL),
  validateRequest(goatIdParamSchema),
  goatController.getById,
);

router.get(
  "/:id/qr",
  requirePermission(PERMISSIONS.VIEW_GOATS, PERMISSIONS.VIEW_OWN_PORTAL),
  validateRequest(goatIdParamSchema),
  goatController.qr,
);

// Write access — MANAGE_GOATS (owner, manager).
router.post(
  "/",
  requirePermission(PERMISSIONS.MANAGE_GOATS),
  validateRequest(registerGoatSchema),
  goatController.register,
);

router.patch(
  "/:id",
  requirePermission(PERMISSIONS.MANAGE_GOATS),
  validateRequest(updateGoatSchema),
  goatController.update,
);

// Weighing — managers and workers (workers complete weigh tasks in the field).
router.post(
  "/:id/weights",
  requirePermission(PERMISSIONS.MANAGE_GOATS, PERMISSIONS.COMPLETE_TASKS),
  validateRequest(addWeightSchema),
  goatController.addWeight,
);

// Weight entry correction/removal — managers only (MANAGE_GOATS).
router.patch(
  "/:id/weights/:weightId",
  requirePermission(PERMISSIONS.MANAGE_GOATS),
  validateRequest(updateWeightSchema),
  goatController.updateWeight,
);

router.delete(
  "/:id/weights/:weightId",
  requirePermission(PERMISSIONS.MANAGE_GOATS),
  validateRequest(weightIdParamSchema),
  goatController.removeWeight,
);

router.delete(
  "/:id",
  requirePermission(PERMISSIONS.MANAGE_GOATS),
  validateRequest(goatIdParamSchema),
  goatController.remove,
);

export default router;
