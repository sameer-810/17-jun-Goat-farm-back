import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { staffController } from "./staff.controller.js";
import {
  createStaffSchema,
  updateStaffSchema,
  listStaffSchema,
  staffIdParamSchema,
  markAttendanceSchema,
  attendanceQuerySchema,
  recordSalarySchema,
  voidSalarySchema,
} from "./staff.validation.js";

const router = express.Router();
const GATE = requirePermission(PERMISSIONS.MANAGE_STAFF);

router.use(authenticate);
router.use(GATE);

router.get("/", validateRequest(listStaffSchema), staffController.list);
router.get("/stats", staffController.stats);
router.get(
  "/:id",
  validateRequest(staffIdParamSchema),
  staffController.profile,
);
router.get(
  "/:id/attendance",
  validateRequest(attendanceQuerySchema),
  staffController.attendance,
);
router.get(
  "/:id/salary",
  validateRequest(staffIdParamSchema),
  staffController.salary,
);

router.post("/", validateRequest(createStaffSchema), staffController.create);
router.patch(
  "/:id",
  validateRequest(updateStaffSchema),
  staffController.update,
);
router.delete(
  "/:id",
  validateRequest(staffIdParamSchema),
  staffController.remove,
);
router.post(
  "/:id/attendance",
  validateRequest(markAttendanceSchema),
  staffController.markAttendance,
);
router.post(
  "/:id/salary",
  validateRequest(recordSalarySchema),
  staffController.recordSalary,
);
router.post(
  "/:id/salary/void",
  validateRequest(voidSalarySchema),
  staffController.voidSalary,
);

export default router;
