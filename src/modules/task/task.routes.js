import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { taskController } from "./task.controller.js";
import {
  assignTaskSchema,
  updateTaskSchema,
  listTasksSchema,
  taskIdParamSchema,
  completeTaskSchema,
  approveTaskSchema,
  rejectTaskSchema,
} from "./task.validation.js";

const router = express.Router();

router.use(authenticate);

// Read — managers/owners see all; workers are scoped to their own in the service.
router.get(
  "/",
  requirePermission(PERMISSIONS.MANAGE_TASKS, PERMISSIONS.COMPLETE_TASKS),
  validateRequest(listTasksSchema),
  taskController.list,
);

router.get(
  "/stats",
  requirePermission(PERMISSIONS.MANAGE_TASKS, PERMISSIONS.COMPLETE_TASKS),
  taskController.stats,
);

router.get(
  "/:id",
  requirePermission(PERMISSIONS.MANAGE_TASKS, PERMISSIONS.COMPLETE_TASKS),
  validateRequest(taskIdParamSchema),
  taskController.getById,
);

// Assign / edit / delete — MANAGE_TASKS (owner, manager).
router.post(
  "/",
  requirePermission(PERMISSIONS.MANAGE_TASKS),
  validateRequest(assignTaskSchema),
  taskController.assign,
);

router.patch(
  "/:id",
  requirePermission(PERMISSIONS.MANAGE_TASKS),
  validateRequest(updateTaskSchema),
  taskController.update,
);

router.delete(
  "/:id",
  requirePermission(PERMISSIONS.MANAGE_TASKS),
  validateRequest(taskIdParamSchema),
  taskController.remove,
);

// Worker actions — COMPLETE_TASKS (service enforces ownership).
router.patch(
  "/:id/start",
  requirePermission(PERMISSIONS.COMPLETE_TASKS, PERMISSIONS.MANAGE_TASKS),
  validateRequest(taskIdParamSchema),
  taskController.start,
);

router.post(
  "/:id/complete",
  requirePermission(PERMISSIONS.COMPLETE_TASKS, PERMISSIONS.MANAGE_TASKS),
  validateRequest(completeTaskSchema),
  taskController.complete,
);

// Approval — APPROVE_TASKS (owner, manager).
router.post(
  "/:id/approve",
  requirePermission(PERMISSIONS.APPROVE_TASKS),
  validateRequest(approveTaskSchema),
  taskController.approve,
);

router.post(
  "/:id/reject",
  requirePermission(PERMISSIONS.APPROVE_TASKS),
  validateRequest(rejectTaskSchema),
  taskController.reject,
);

// Reopen an approved task back to submitted — APPROVE_TASKS (owner, manager).
router.post(
  "/:id/reopen",
  requirePermission(PERMISSIONS.APPROVE_TASKS),
  validateRequest(taskIdParamSchema),
  taskController.reopen,
);

export default router;
