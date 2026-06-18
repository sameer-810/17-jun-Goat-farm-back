import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { financeController } from "./finance.controller.js";
import {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsSchema,
  pnlQuerySchema,
  txIdParamSchema,
  goatIdParamSchema,
} from "./finance.validation.js";

const router = express.Router();
const GATE = requirePermission(PERMISSIONS.MANAGE_FINANCE);

router.use(authenticate);
router.use(GATE);

router.get(
  "/transactions",
  validateRequest(listTransactionsSchema),
  financeController.list,
);
router.post(
  "/transactions",
  validateRequest(createTransactionSchema),
  financeController.create,
);
router.patch(
  "/transactions/:id",
  validateRequest(updateTransactionSchema),
  financeController.update,
);
router.delete(
  "/transactions/:id",
  validateRequest(txIdParamSchema),
  financeController.remove,
);

router.get("/pnl", validateRequest(pnlQuerySchema), financeController.pnl);
router.get("/stats", financeController.stats);
router.get(
  "/goat/:goatId/profitability",
  validateRequest(goatIdParamSchema),
  financeController.goatProfitability,
);

export default router;
