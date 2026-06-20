import { BuyerModel, SaleModel } from "./sales.model.js";
import { GoatModel } from "../goat/goat.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class SalesRepository {
  createBuyer(data) {
    return BuyerModel.create(data);
  }
  listBuyers(search) {
    const q = { isDeleted: false };
    if (search) q.name = { $regex: search, $options: "i" };
    return BuyerModel.find(q).sort({ name: 1 }).limit(100).lean();
  }
  findBuyer(id) {
    return BuyerModel.findOne({ _id: id, isDeleted: false });
  }
  findBuyerByPhone(phone) {
    if (!phone) return null;
    return BuyerModel.findOne({ phone, isDeleted: false });
  }
  updateBuyer(id, patch) {
    return BuyerModel.findOneAndUpdate({ _id: id, isDeleted: false }, patch, {
      new: true,
    });
  }
  softDeleteBuyer(id) {
    return BuyerModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true },
      { new: true },
    );
  }

  /**
   * S3: atomically claim a goat for sale. Flips status to "sold" only if it is
   * not already sold; returns true when this call won the race.
   */
  async claimGoatForSale(goatId) {
    const res = await GoatModel.updateOne(
      { _id: goatId, isDeleted: false, status: { $ne: "sold" } },
      { $set: { status: "sold" } },
    );
    return (res.modifiedCount || 0) === 1;
  }
  /** Reset a goat back to active (used by sale void). */
  reactivateGoat(goatId) {
    return GoatModel.updateOne(
      { _id: goatId, isDeleted: false },
      { $set: { status: "active" } },
    );
  }

  createSale(data) {
    return SaleModel.create(data);
  }
  findSaleById(id) {
    return SaleModel.findOne({ _id: id, isDeleted: false })
      .populate("goatId", "goatId name photo")
      .populate("recordedBy", "firstName lastName role");
  }
  saleForGoat(goatId) {
    return SaleModel.findOne({ goatId, isDeleted: false })
      .sort({ createdAt: -1 })
      .lean();
  }
  /** Atomically mark a sale voided once; null if already voided/missing. */
  voidSale(id, actorId) {
    return SaleModel.findOneAndUpdate(
      { _id: id, isDeleted: false, voided: false },
      {
        $set: {
          voided: true,
          isDeleted: true,
          voidedAt: new Date(),
          voidedBy: actorId || null,
        },
      },
      { new: true },
    );
  }
  list({ page, limit, from, to }) {
    const query = { isDeleted: false };
    if (from || to) {
      query.saleDate = {};
      if (from) query.saleDate.$gte = new Date(from);
      if (to) query.saleDate.$lte = new Date(to);
    }
    return runPagedQuery({
      model: SaleModel,
      query,
      page,
      limit,
      sortBy: "saleDate",
      sortDir: "desc",
      populate: { path: "goatId", select: "goatId name photo" },
    });
  }
  async stats() {
    // S4: client hand-overs (wasClientOwned) are not farm income — exclude them
    // from revenue/profit, but still count them.
    const agg = await SaleModel.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: {
            $sum: { $cond: ["$wasClientOwned", 0, "$salePrice"] },
          },
          profit: {
            $sum: { $cond: ["$wasClientOwned", 0, "$profit"] },
          },
        },
      },
    ]);
    return {
      count: agg[0]?.count || 0,
      revenue: agg[0]?.revenue || 0,
      profit: agg[0]?.profit || 0,
    };
  }
}

export const salesRepository = new SalesRepository();
