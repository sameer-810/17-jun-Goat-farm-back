import { BuyerModel, SaleModel } from "./sales.model.js";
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
    const agg = await SaleModel.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: { $sum: "$salePrice" },
          profit: { $sum: "$profit" },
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
