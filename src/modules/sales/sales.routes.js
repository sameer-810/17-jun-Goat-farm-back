import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { salesController } from "./sales.controller.js";
import {
  createBuyerSchema,
  listBuyersSchema,
  sellGoatSchema,
  listSalesSchema,
  saleIdParamSchema,
  buyerIdParamSchema,
  updateBuyerSchema,
} from "./sales.validation.js";

const router = express.Router();
const GATE = requirePermission(PERMISSIONS.MANAGE_SALES);

router.use(authenticate);
router.use(GATE);

router.get(
  "/buyers",
  validateRequest(listBuyersSchema),
  salesController.listBuyers,
);
router.post(
  "/buyers",
  validateRequest(createBuyerSchema),
  salesController.createBuyer,
);
router.patch(
  "/buyers/:id",
  validateRequest(updateBuyerSchema),
  salesController.updateBuyer,
);
router.delete(
  "/buyers/:id",
  validateRequest(buyerIdParamSchema),
  salesController.deleteBuyer,
);

router.get("/", validateRequest(listSalesSchema), salesController.list);
router.get("/stats", salesController.stats);
router.post("/", validateRequest(sellGoatSchema), salesController.sell);
router.get("/:id", validateRequest(saleIdParamSchema), salesController.getById);
router.post(
  "/:id/void",
  validateRequest(saleIdParamSchema),
  salesController.voidSale,
);

export default router;
