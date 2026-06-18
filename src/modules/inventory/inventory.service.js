import { inventoryRepository } from "./inventory.repository.js";
import { notificationService } from "../notification/notification.service.js";
import { AppError } from "../../utils/AppError.js";

class InventoryService {
  async createItem(payload, actorId) {
    const item = await inventoryRepository.createItem({
      name: payload.name,
      category: payload.category || "feed",
      unit: payload.unit || "kg",
      currentStock: payload.openingStock || 0,
      minStock: payload.minStock || 0,
      costPerUnit: payload.costPerUnit || 0,
      supplier: payload.supplier || "",
      notes: payload.notes || "",
    });
    if (payload.openingStock && payload.openingStock > 0) {
      await inventoryRepository.createMovement({
        itemId: item._id,
        type: "in",
        quantity: payload.openingStock,
        balanceAfter: item.currentStock,
        reason: "Opening stock",
        performedBy: actorId,
      });
    }
    return item;
  }

  async getItem(id) {
    const item = await inventoryRepository.findItemById(id);
    if (!item) throw new AppError("Item not found", 404);
    return item;
  }

  async listItems(params) {
    const result = await inventoryRepository.listItems(params);
    if (params.lowStockOnly) {
      result.items = result.items.filter(
        (i) => i.minStock > 0 && i.currentStock <= i.minStock,
      );
    }
    return result;
  }

  async updateItem(id, patch) {
    const item = await inventoryRepository.findItemById(id);
    if (!item) throw new AppError("Item not found", 404);
    const update = {};
    for (const f of [
      "name",
      "category",
      "unit",
      "minStock",
      "costPerUnit",
      "supplier",
      "notes",
    ]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    return await inventoryRepository.updateItem(id, update);
  }

  async removeItem(id) {
    const item = await inventoryRepository.findItemById(id);
    if (!item) throw new AppError("Item not found", 404);
    await inventoryRepository.softDeleteItem(id);
    return { message: "Item removed" };
  }

  /**
   * Records a stock movement and updates the balance.
   * type "in"/"out" apply a delta; "adjust" sets an absolute value.
   */
  async recordMovement(id, { type, quantity, reason, relatedGoat }, actorId) {
    const item = await inventoryRepository.findItemById(id);
    if (!item) throw new AppError("Item not found", 404);
    if (quantity <= 0) throw new AppError("Quantity must be positive", 400);

    let updated;
    let appliedQty;
    if (type === "in") {
      appliedQty = quantity;
      updated = await inventoryRepository.applyDelta(id, quantity);
    } else if (type === "out") {
      if (quantity > item.currentStock) {
        throw new AppError("Not enough stock", 400);
      }
      appliedQty = -quantity;
      updated = await inventoryRepository.applyDelta(id, -quantity);
    } else {
      // adjust — set absolute count
      appliedQty = quantity - item.currentStock;
      updated = await inventoryRepository.setStock(id, quantity);
    }

    const movement = await inventoryRepository.createMovement({
      itemId: id,
      type,
      quantity: appliedQty,
      balanceAfter: updated.currentStock,
      reason: reason || "",
      relatedGoat: relatedGoat || null,
      performedBy: actorId,
    });

    // Low-stock alert: fire when a movement crosses the reorder threshold.
    const wasLow = item.minStock > 0 && item.currentStock <= item.minStock;
    const isLow =
      updated.minStock > 0 && updated.currentStock <= updated.minStock;
    if (isLow && !wasLow) {
      notificationService.notifyAdmins({
        type: "low_stock",
        title: `Low stock: ${updated.name}`,
        message: `${updated.name} is down to ${updated.currentStock} ${updated.unit} (reorder at ${updated.minStock}).`,
        channels: ["in_app"],
        priority: "high",
        data: { itemId: String(updated._id) },
      });
    }

    return { item: updated, movement };
  }

  async movements(id, limit) {
    await this.getItem(id);
    return await inventoryRepository.listMovements(id, limit);
  }

  async alerts() {
    return await inventoryRepository.lowStock();
  }

  async stats() {
    return await inventoryRepository.stats();
  }
}

export const inventoryService = new InventoryService();
