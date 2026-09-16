import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { userController } from "./user.controller.js";
import {
  updateProfileSchema,
  changePasswordSchema,
  deleteMeSchema,
  listUsersSchema,
  createUserSchema,
  userIdParamSchema,
  setActiveSchema,
  updateRoleSchema,
} from "./user.validation.js";

const router = express.Router();

router.use(authenticate);

// Self-service
router.get("/me", userController.getMe);
router.patch(
  "/me",
  validateRequest(updateProfileSchema),
  userController.updateMe,
);
router.post(
  "/me/change-password",
  validateRequest(changePasswordSchema),
  userController.changePassword,
);
router.delete("/me", validateRequest(deleteMeSchema), userController.deleteMe);

// Management (Owner, or Manager with MANAGE_USERS)
router.get(
  "/",
  requirePermission(PERMISSIONS.MANAGE_USERS),
  validateRequest(listUsersSchema),
  userController.list,
);
router.post(
  "/",
  requirePermission(PERMISSIONS.MANAGE_USERS),
  validateRequest(createUserSchema),
  userController.create,
);
router.get(
  "/:id",
  requirePermission(PERMISSIONS.MANAGE_USERS),
  validateRequest(userIdParamSchema),
  userController.getById,
);
router.patch(
  "/:id/active",
  requirePermission(PERMISSIONS.MANAGE_USERS),
  validateRequest(setActiveSchema),
  userController.setActive,
);
// Changing roles / permissions is a settings-level action — Owner only by default.
router.patch(
  "/:id/role",
  requirePermission(PERMISSIONS.MANAGE_SETTINGS),
  validateRequest(updateRoleSchema),
  userController.updateRole,
);

export default router;
