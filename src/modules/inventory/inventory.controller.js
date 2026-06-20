import { inventoryService } from "./inventory.service.js";
import {
  toItemDto,
  toItemListDto,
  toMovementDto,
  toMovementListDto,
} from "./inventory.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const inventoryController = {
  createItem: asyncHandler(async (req, res) => {
    const item = await inventoryService.createItem(
      req.validated.body,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "inventory.create_item",
      entityType: "InventoryItem",
      entityId: item._id,
      description: item.name,
    });
    sendSuccess(res, { statusCode: 201, data: toItemDto(item) });
  }),

  listItems: asyncHandler(async (req, res) => {
    const result = await inventoryService.listItems(req.validated.query);
    sendSuccess(res, {
      data: toItemListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getItem: asyncHandler(async (req, res) => {
    const item = await inventoryService.getItem(req.validated.params.id);
    sendSuccess(res, { data: toItemDto(item) });
  }),

  updateItem: asyncHandler(async (req, res) => {
    const item = await inventoryService.updateItem(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toItemDto(item) });
  }),

  removeItem: asyncHandler(async (req, res) => {
    const result = await inventoryService.removeItem(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),

  recordMovement: asyncHandler(async (req, res) => {
    const { item, movement } = await inventoryService.recordMovement(
      req.validated.params.id,
      req.validated.body,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "inventory.movement",
      entityType: "InventoryItem",
      entityId: item._id,
      description: `${movement.type} ${Math.abs(movement.quantity)} ${item.unit} of ${item.name}`,
    });
    sendSuccess(res, {
      data: { item: toItemDto(item), movement: toMovementDto(movement) },
    });
  }),

  reverseMovement: asyncHandler(async (req, res) => {
    const { item, movement } = await inventoryService.reverseMovement(
      req.validated.params.movementId,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "inventory.reverse_movement",
      entityType: "InventoryItem",
      entityId: item._id,
      description: `Reversed movement on ${item.name}`,
    });
    sendSuccess(res, {
      data: { item: toItemDto(item), movement: toMovementDto(movement) },
    });
  }),

  movements: asyncHandler(async (req, res) => {
    const items = await inventoryService.movements(req.validated.params.id, 50);
    sendSuccess(res, { data: toMovementListDto(items) });
  }),

  alerts: asyncHandler(async (req, res) => {
    const items = await inventoryService.alerts();
    sendSuccess(res, { data: toItemListDto(items) });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await inventoryService.stats();
    sendSuccess(res, { data });
  }),
};

export { inventoryController };
