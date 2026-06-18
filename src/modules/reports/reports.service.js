import { GoatModel } from "../goat/goat.model.js";
import { TransactionModel } from "../finance/finance.model.js";
import { TaskModel } from "../task/task.model.js";
import { HealthRecordModel } from "../health/health.model.js";
import { StaffModel } from "../staff/staff.model.js";
import { SaleModel } from "../sales/sales.model.js";
import { financeRepository } from "../finance/finance.repository.js";
import { billingRepository } from "../billing/billing.repository.js";
import { goatRepository } from "../goat/goat.repository.js";

function csvEscape(v) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCsv(headers, rows) {
  const head = headers.map((h) => h.label).join(",");
  const body = rows
    .map((r) =>
      headers
        .map((h) =>
          csvEscape(typeof h.value === "function" ? h.value(r) : r[h.key]),
        )
        .join(","),
    )
    .join("\n");
  return `${head}\n${body}`;
}

class ReportsService {
  async farm() {
    const stats = await goatRepository.stats();
    const [deceased, breeds] = await Promise.all([
      GoatModel.countDocuments({ isDeleted: false, status: "deceased" }),
      GoatModel.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: "$breed", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
    ]);
    const active = await GoatModel.countDocuments({
      isDeleted: false,
      status: "active",
    });
    return {
      total: stats.total,
      active,
      sick: stats.sick,
      sold: stats.sold,
      deceased,
      farmOwned: stats.farm,
      adPali: stats.client,
      male: stats.gender.male,
      female: stats.gender.female,
      byBreed: breeds.map((b) => ({
        breed: b._id || "Unknown",
        count: b.count,
      })),
    };
  }

  async monthlySeries(months = 6) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
    const rows = await TransactionModel.aggregate([
      { $match: { isDeleted: false, date: { $gte: start } } },
      {
        $group: {
          _id: { y: { $year: "$date" }, m: { $month: "$date" }, type: "$type" },
          total: { $sum: "$amount" },
        },
      },
    ]);
    const series = [];
    for (let i = 0; i < months; i++) {
      const d = new Date(
        now.getFullYear(),
        now.getMonth() - (months - 1) + i,
        1,
      );
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const income =
        rows.find(
          (r) => r._id.y === y && r._id.m === m && r._id.type === "income",
        )?.total || 0;
      const expense =
        rows.find(
          (r) => r._id.y === y && r._id.m === m && r._id.type === "expense",
        )?.total || 0;
      series.push({
        month: `${y}-${String(m).padStart(2, "0")}`,
        income,
        expense,
        net: income - expense,
      });
    }
    return series;
  }

  async financial(params) {
    const pnl = await financeRepository.pnl(params);
    const series = await this.monthlySeries(6);
    const billing = await billingRepository.stats({});
    return {
      ...pnl,
      adPaliIncome: pnl.incomeByCategory.adpali_fee || 0,
      salesRevenue: pnl.incomeByCategory.goat_sale || 0,
      monthly: series,
      outstanding: billing.outstanding,
      collected: billing.collected,
    };
  }

  async operational() {
    const now = new Date();
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const endOfDay = new Date(startOfDay.getTime() + 86400000);
    const [
      tasksToday,
      awaitingApproval,
      approvedTasks,
      vaccinations,
      dewormings,
      overdueHealth,
      staffCount,
    ] = await Promise.all([
      TaskModel.countDocuments({
        isDeleted: false,
        dueDate: { $gte: startOfDay, $lt: endOfDay },
      }),
      TaskModel.countDocuments({ isDeleted: false, status: "submitted" }),
      TaskModel.countDocuments({ isDeleted: false, status: "approved" }),
      HealthRecordModel.countDocuments({
        isDeleted: false,
        type: "vaccination",
        status: "completed",
      }),
      HealthRecordModel.countDocuments({
        isDeleted: false,
        type: "deworming",
        status: "completed",
      }),
      HealthRecordModel.countDocuments({ isDeleted: false, status: "overdue" }),
      StaffModel.countDocuments({ isDeleted: false, status: "active" }),
    ]);
    return {
      tasksToday,
      awaitingApproval,
      approvedTasks,
      vaccinations,
      dewormings,
      overdueHealth,
      activeStaff: staffCount,
    };
  }

  async overview() {
    const [farm, financial, operational] = await Promise.all([
      this.farm(),
      this.financial({}),
      this.operational(),
    ]);
    return { farm, financial, operational };
  }

  async exportCsv(type) {
    if (type === "goats") {
      const goats = await GoatModel.find({ isDeleted: false })
        .select(
          "goatId name breed gender status healthStatus purchasePrice currentValue ownership",
        )
        .lean();
      return toCsv(
        [
          { label: "Goat ID", key: "goatId" },
          { label: "Name", key: "name" },
          { label: "Breed", key: "breed" },
          { label: "Gender", key: "gender" },
          { label: "Status", key: "status" },
          { label: "Health", key: "healthStatus" },
          { label: "Purchase", key: "purchasePrice" },
          { label: "Value", key: "currentValue" },
          { label: "Ownership", value: (g) => g.ownership?.type || "farm" },
        ],
        goats,
      );
    }
    if (type === "sales") {
      const sales = await SaleModel.find({ isDeleted: false }).lean();
      return toCsv(
        [
          { label: "Invoice", key: "invoiceNo" },
          { label: "Goat", key: "goatName" },
          { label: "Buyer", key: "buyerName" },
          { label: "Price", key: "salePrice" },
          { label: "Profit", key: "profit" },
          {
            label: "Date",
            value: (s) => new Date(s.saleDate).toISOString().slice(0, 10),
          },
        ],
        sales,
      );
    }
    // transactions (default)
    const txs = await TransactionModel.find({ isDeleted: false })
      .sort({ date: -1 })
      .limit(2000)
      .lean();
    return toCsv(
      [
        {
          label: "Date",
          value: (t) => new Date(t.date).toISOString().slice(0, 10),
        },
        { label: "Type", key: "type" },
        { label: "Category", key: "category" },
        { label: "Amount", key: "amount" },
        { label: "Source", key: "source" },
        { label: "Description", key: "description" },
      ],
      txs,
    );
  }
}

export const reportsService = new ReportsService();
