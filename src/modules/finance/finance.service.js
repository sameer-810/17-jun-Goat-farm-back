import { financeRepository } from "./finance.repository.js";
import { goatRepository } from "../goat/goat.repository.js";
import { AppError } from "../../utils/AppError.js";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "./finance.model.js";

function monthRange(d = new Date()) {
  const from = new Date(d.getFullYear(), d.getMonth(), 1);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
  return { from, to };
}

class FinanceService {
  validateCategory(type, category) {
    const valid = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!valid.includes(category)) {
      throw new AppError(`Invalid ${type} category: ${category}`, 400);
    }
  }

  /**
   * Shared entry point used by manual entry AND by other modules
   * (sales → income, billing → adpali income, staff → salary expense).
   */
  async record(data) {
    return await financeRepository.create({
      type: data.type,
      category: data.category,
      amount: data.amount,
      date: data.date || new Date(),
      description: data.description || "",
      paymentMethod: data.paymentMethod || "",
      relatedGoat: data.relatedGoat || null,
      relatedStaff: data.relatedStaff || null,
      relatedClient: data.relatedClient || null,
      relatedSale: data.relatedSale || null,
      relatedInvoice: data.relatedInvoice || null,
      source: data.source || "manual",
      recordedBy: data.recordedBy || null,
    });
  }

  async createManual(payload, actorId) {
    this.validateCategory(payload.type, payload.category);
    return await this.record({
      ...payload,
      source: "manual",
      recordedBy: actorId,
    });
  }

  async list(params) {
    return await financeRepository.list(params);
  }

  async update(id, patch) {
    const tx = await financeRepository.findById(id);
    if (!tx) throw new AppError("Transaction not found", 404);
    // System-generated rows (salary/sale/adpali/reversal) must not be silently
    // edited — they'd desync the salary/invoice/sale records. Reverse instead.
    if (tx.source !== "manual") {
      throw new AppError(
        "System-generated transactions can't be edited. Reverse the source action instead.",
        400,
      );
    }
    const update = {};
    for (const f of [
      "category",
      "amount",
      "date",
      "description",
      "paymentMethod",
    ]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    // Re-validate category against the (immutable) type so an expense can't be
    // moved to an income-only category and vice-versa.
    this.validateCategory(tx.type, update.category ?? tx.category);
    return await financeRepository.update(id, update);
  }

  async remove(id) {
    const tx = await financeRepository.findById(id);
    if (!tx) throw new AppError("Transaction not found", 404);
    if (tx.source !== "manual") {
      throw new AppError(
        "System-generated transactions can't be deleted. Reverse the source action instead.",
        400,
      );
    }
    await financeRepository.softDelete(id);
    return { message: "Transaction removed" };
  }

  /**
   * Posts a compensating entry that cancels an existing transaction (same type
   * & category, negative amount) so P&L nets to zero without destroying the
   * audit trail. Used by salary void, payment reversal, and sale void.
   * Returns the reversal transaction (capture its _id if you need to track it).
   */
  async reverse(originalId, { actorId = null, reason = "" } = {}) {
    const orig = await financeRepository.findById(originalId);
    if (!orig) throw new AppError("Original transaction not found", 404);
    if (orig.source === "reversal") {
      throw new AppError("A reversal cannot itself be reversed", 400);
    }
    return await this.record({
      type: orig.type,
      category: orig.category,
      amount: -Math.abs(orig.amount),
      date: new Date(),
      description: reason || `Reversal of ${orig.category} (${orig._id})`,
      relatedGoat: orig.relatedGoat?._id || orig.relatedGoat,
      relatedStaff: orig.relatedStaff,
      relatedClient: orig.relatedClient,
      relatedSale: orig.relatedSale,
      relatedInvoice: orig.relatedInvoice,
      source: "reversal",
      recordedBy: actorId,
    });
  }

  async pnl(params) {
    return await financeRepository.pnl(params);
  }

  /** Per-goat profitability: sale proceeds − purchase price − tagged expenses. */
  async goatProfitability(goatId) {
    const goat = await goatRepository.findById(goatId);
    if (!goat) throw new AppError("Goat not found", 404);
    const expenses = await financeRepository.sumExpensesForGoat(goat._id);
    const purchase = goat.purchasePrice || 0;
    // sale income tagged to this goat
    const saleAgg = await financeRepository.list({
      page: 1,
      limit: 100,
      type: "income",
      category: "goat_sale",
      relatedGoat: goat._id,
    });
    const saleIncome = (saleAgg.items || []).reduce((s, t) => s + t.amount, 0);
    const totalCost = purchase + expenses;
    const profit = saleIncome - totalCost;
    return {
      goatId: String(goat._id),
      goatCode: goat.goatId,
      purchasePrice: purchase,
      currentValue: goat.currentValue || 0,
      expenses,
      totalCost,
      saleIncome,
      profit,
      status: goat.status,
      ownershipType: goat.ownership?.type || "farm",
    };
  }

  async stats() {
    const { from, to } = monthRange();
    const month = await financeRepository.pnl({ from, to });
    const all = await financeRepository.pnl({});
    return {
      monthIncome: month.income,
      monthExpense: month.expense,
      monthNet: month.net,
      totalNet: all.net,
    };
  }
}

export const financeService = new FinanceService();
