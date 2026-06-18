import { TransactionModel } from "./finance.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class FinanceRepository {
  create(data) {
    return TransactionModel.create(data);
  }

  findById(id) {
    return TransactionModel.findOne({ _id: id, isDeleted: false })
      .populate("relatedGoat", "goatId name")
      .populate("recordedBy", "firstName lastName role");
  }

  list({ page, limit, type, category, relatedGoat, from, to }) {
    const query = { isDeleted: false };
    if (type) query.type = type;
    if (category) query.category = category;
    if (relatedGoat) query.relatedGoat = relatedGoat;
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    return runPagedQuery({
      model: TransactionModel,
      query,
      page,
      limit,
      sortBy: "date",
      sortDir: "desc",
      populate: { path: "relatedGoat", select: "goatId name" },
    });
  }

  update(id, patch) {
    return TransactionModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      patch,
      { new: true },
    );
  }

  softDelete(id) {
    return TransactionModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date() },
      { new: true },
    );
  }

  /** Aggregated P&L for a date range. */
  async pnl({ from, to }) {
    const match = { isDeleted: false };
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = new Date(from);
      if (to) match.date.$lte = new Date(to);
    }
    const rows = await TransactionModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: { type: "$type", category: "$category" },
          total: { $sum: "$amount" },
        },
      },
    ]);
    let income = 0;
    let expense = 0;
    const incomeByCategory = {};
    const expenseByCategory = {};
    for (const r of rows) {
      if (r._id.type === "income") {
        income += r.total;
        incomeByCategory[r._id.category] = r.total;
      } else {
        expense += r.total;
        expenseByCategory[r._id.category] = r.total;
      }
    }
    return {
      income,
      expense,
      net: income - expense,
      incomeByCategory,
      expenseByCategory,
    };
  }

  async sumExpensesForGoat(goatId) {
    const agg = await TransactionModel.aggregate([
      { $match: { isDeleted: false, type: "expense", relatedGoat: goatId } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    return agg[0]?.total || 0;
  }
}

export const financeRepository = new FinanceRepository();
