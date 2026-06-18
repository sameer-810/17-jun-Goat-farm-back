import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { clientController } from "./client.controller.js";
import {
  onboardClientSchema,
  updateClientSchema,
  userIdParamSchema,
  assignGoatSchema,
  unassignGoatSchema,
} from "./client.validation.js";

const router = express.Router();
const GATE = requirePermission(PERMISSIONS.MANAGE_BILLING);

router.use(authenticate);
router.use(GATE);

router.get("/", clientController.list);
router.post(
  "/",
  validateRequest(onboardClientSchema),
  clientController.onboard,
);
router.get(
  "/:userId",
  validateRequest(userIdParamSchema),
  clientController.profile,
);
router.patch(
  "/:userId",
  validateRequest(updateClientSchema),
  clientController.update,
);
router.post(
  "/:userId/assign-goat",
  validateRequest(assignGoatSchema),
  clientController.assignGoat,
);
router.post(
  "/:userId/unassign-goat",
  validateRequest(unassignGoatSchema),
  clientController.unassignGoat,
);

export default router;
