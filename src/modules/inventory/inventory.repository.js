import { InventoryItemModel, StockMovementModel } from "./inventory.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class InventoryRepository {
  async createItem(data) {
    return await InventoryItemModel.create(data);
  }

  async findItemById(id) {
    return await InventoryItemModel.findOne({ _id: id, isDeleted: false });
  }

  async listItems({ page, limit, category, search }) {
    const query = { isDeleted: false };
    if (category) query.category = category;
    if (search) query.name = { $regex: search, $options: "i" };
    return await runPagedQuery({
      model: InventoryItemModel,
      query,
      page,
      limit,
      sortBy: "name",
      sortDir: "asc",
    });
  }

  async updateItem(id, patch) {
    return await InventoryItemModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      patch,
      {
        new: true,
      },
    );
  }

  /** Atomically applies a stock delta and returns the updated item. */
  async applyDelta(id, delta) {
    return await InventoryItemModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $inc: { currentStock: delta } },
      { new: true },
    );
  }

  /**
   * Atomic, non-negative stock-out: only decrements when enough stock exists.
   * Returns null if the item is missing/deleted or stock is insufficient.
   */
  async decrementStock(id, qty) {
    return await InventoryItemModel.findOneAndUpdate(
      { _id: id, isDeleted: false, currentStock: { $gte: qty } },
      { $inc: { currentStock: -qty } },
      { new: true },
    );
  }

  async setStock(id, value) {
    return await InventoryItemModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $set: { currentStock: value } },
      { new: true },
    );
  }

  async softDeleteItem(id) {
    return await InventoryItemModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date() },
      { new: true },
    );
  }

  async createMovement(data) {
    return await StockMovementModel.create(data);
  }

  async findMovementById(id) {
    return await StockMovementModel.findById(id);
  }

  /** True if a compensating movement already reverses the given movement. */
  async hasReversal(movementId) {
    return await StockMovementModel.exists({ reversalOf: movementId });
  }

  async listMovements(itemId, limit = 50) {
    return await StockMovementModel.find({ itemId })
      .populate("performedBy", "firstName lastName role")
      .populate("relatedGoat", "goatId name")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  async lowStock() {
    return await InventoryItemModel.find({
      isDeleted: false,
      minStock: { $gt: 0 },
      $expr: { $lte: ["$currentStock", "$minStock"] },
    })
      .sort({ category: 1, name: 1 })
      .lean();
  }

  async stats() {
    const [items, low, valueAgg] = await Promise.all([
      InventoryItemModel.countDocuments({ isDeleted: false }),
      InventoryItemModel.countDocuments({
        isDeleted: false,
        minStock: { $gt: 0 },
        $expr: { $lte: ["$currentStock", "$minStock"] },
      }),
      InventoryItemModel.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: null,
            total: { $sum: { $multiply: ["$currentStock", "$costPerUnit"] } },
          },
        },
      ]),
    ]);
    return { items, lowStock: low, stockValue: valueAgg[0]?.total || 0 };
  }
}

export const inventoryRepository = new InventoryRepository();
