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
    if (item.currentStock > 0) {
      throw new AppError(
        "Cannot delete an item with stock on hand; clear stock first",
        400,
      );
    }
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
      // Atomic + non-negative: decrement only if enough stock remains.
      appliedQty = -quantity;
      updated = await inventoryRepository.decrementStock(id, quantity);
      if (!updated) throw new AppError("Not enough stock", 400);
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

  /**
   * Posts a compensating movement that undoes an earlier one. The reversal
   * applies the opposite signed delta and is linked via `reversalOf`.
   */
  async reverseMovement(movementId, actorId) {
    const original = await inventoryRepository.findMovementById(movementId);
    if (!original) throw new AppError("Movement not found", 404);
    if (original.reversalOf) {
      throw new AppError("A reversal cannot itself be reversed", 400);
    }
    if (await inventoryRepository.hasReversal(movementId)) {
      throw new AppError("Movement already reversed", 400);
    }

    const item = await inventoryRepository.findItemById(original.itemId);
    if (!item) throw new AppError("Item not found", 404);

    const delta = -original.quantity; // opposite of what was applied
    let updated;
    if (delta < 0) {
      // Reversal removes stock — guard against going negative.
      updated = await inventoryRepository.decrementStock(item._id, -delta);
      if (!updated) {
        throw new AppError("Not enough stock to reverse this movement", 400);
      }
    } else {
      updated = await inventoryRepository.applyDelta(item._id, delta);
    }

    const movement = await inventoryRepository.createMovement({
      itemId: item._id,
      type: original.type,
      quantity: delta,
      balanceAfter: updated.currentStock,
      reason: `Reversal of movement ${String(original._id)}`,
      relatedGoat: original.relatedGoat || null,
      performedBy: actorId,
      reversalOf: original._id,
    });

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
