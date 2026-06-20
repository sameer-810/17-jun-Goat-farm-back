import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { inventoryController } from "./inventory.controller.js";
import {
  createItemSchema,
  updateItemSchema,
  listItemsSchema,
  itemIdParamSchema,
  movementSchema,
  reverseMovementSchema,
} from "./inventory.validation.js";

const router = express.Router();
const GATE = requirePermission(PERMISSIONS.MANAGE_INVENTORY);

router.use(authenticate);
router.use(GATE);

router.get(
  "/items",
  validateRequest(listItemsSchema),
  inventoryController.listItems,
);
router.get("/alerts", inventoryController.alerts);
router.get("/stats", inventoryController.stats);
router.get(
  "/items/:id",
  validateRequest(itemIdParamSchema),
  inventoryController.getItem,
);
router.get(
  "/items/:id/movements",
  validateRequest(itemIdParamSchema),
  inventoryController.movements,
);

router.post(
  "/items",
  validateRequest(createItemSchema),
  inventoryController.createItem,
);
router.patch(
  "/items/:id",
  validateRequest(updateItemSchema),
  inventoryController.updateItem,
);
router.delete(
  "/items/:id",
  validateRequest(itemIdParamSchema),
  inventoryController.removeItem,
);
router.post(
  "/items/:id/movements",
  validateRequest(movementSchema),
  inventoryController.recordMovement,
);
router.post(
  "/movements/:movementId/reverse",
  validateRequest(reverseMovementSchema),
  inventoryController.reverseMovement,
);

export default router;
