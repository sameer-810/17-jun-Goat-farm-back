import {
  PackageModel,
  SubscriptionModel,
  InvoiceModel,
  PaymentModel,
} from "./billing.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class BillingRepository {
  // ---- Packages ----
  createPackage(data) {
    return PackageModel.create(data);
  }
  listPackages(includeInactive = false) {
    const q = { isDeleted: false };
    if (!includeInactive) q.isActive = true;
    return PackageModel.find(q).sort({ monthlyAmount: 1 }).lean();
  }
  findPackage(id) {
    return PackageModel.findOne({ _id: id, isDeleted: false });
  }
  updatePackage(id, patch) {
    return PackageModel.findOneAndUpdate({ _id: id, isDeleted: false }, patch, {
      new: true,
    });
  }

  // ---- Subscriptions ----
  createSubscription(data) {
    return SubscriptionModel.create(data);
  }
  activeSubscriptionForGoat(goatId) {
    return SubscriptionModel.findOne({ goatId, status: "active" });
  }
  activeSubscriptions() {
    return SubscriptionModel.find({ status: "active" })
      .populate("goatId", "goatId name ownership")
      .lean();
  }
  subscriptionsForClient(clientUserId) {
    return SubscriptionModel.find({ clientUserId, status: "active" })
      .populate("goatId", "goatId name photo")
      .lean();
  }
  stopSubscription(goatId) {
    return SubscriptionModel.findOneAndUpdate(
      { goatId, status: "active" },
      { status: "stopped", stoppedAt: new Date() },
      { new: true },
    );
  }

  // ---- Invoices ----
  createInvoice(data) {
    return InvoiceModel.create(data);
  }
  findInvoiceById(id) {
    return InvoiceModel.findOne({ _id: id, isDeleted: false }).populate(
      "clientUserId",
      "firstName lastName email phone",
    );
  }
  findInvoiceByClientPeriod(clientUserId, period) {
    return InvoiceModel.findOne({ clientUserId, period, isDeleted: false });
  }
  updateInvoice(id, patch) {
    return InvoiceModel.findOneAndUpdate({ _id: id, isDeleted: false }, patch, {
      new: true,
    }).populate("clientUserId", "firstName lastName email phone");
  }
  listInvoices({ page, limit, status, clientUserId, period }) {
    const query = { isDeleted: false };
    if (status) query.status = status;
    if (clientUserId) query.clientUserId = clientUserId;
    if (period) query.period = period;
    return runPagedQuery({
      model: InvoiceModel,
      query,
      page,
      limit,
      sortBy: "createdAt",
      sortDir: "desc",
      populate: { path: "clientUserId", select: "firstName lastName email" },
    });
  }
  async markOverdue() {
    const res = await InvoiceModel.updateMany(
      { isDeleted: false, status: "due", dueDate: { $lt: new Date() } },
      { $set: { status: "overdue" } },
    );
    return res.modifiedCount || 0;
  }
  overdueNotReminded() {
    return InvoiceModel.find({
      isDeleted: false,
      status: "overdue",
      reminderSent: false,
    }).lean();
  }
  markReminded(id) {
    return InvoiceModel.findByIdAndUpdate(id, { reminderSent: true });
  }

  // ---- Payments ----
  createPayment(data) {
    return PaymentModel.create(data);
  }
  paymentsForClient(clientUserId) {
    return PaymentModel.find({ clientUserId })
      .sort({ paidAt: -1 })
      .limit(50)
      .lean();
  }
  paymentsForInvoice(invoiceId) {
    return PaymentModel.find({ invoiceId }).sort({ paidAt: -1 }).lean();
  }

  // ---- Stats ----
  async stats(scope = {}) {
    const base = { isDeleted: false, ...scope };
    const monthKey = new Date().toISOString().slice(0, 7);
    const [dueAgg, paidAgg, monthAgg, overdueCount] = await Promise.all([
      InvoiceModel.aggregate([
        { $match: { ...base, status: { $in: ["due", "overdue"] } } },
        {
          $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } },
        },
      ]),
      InvoiceModel.aggregate([
        { $match: { ...base, status: "paid" } },
        {
          $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } },
        },
      ]),
      InvoiceModel.aggregate([
        { $match: { ...base, status: "paid", period: monthKey } },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
      InvoiceModel.countDocuments({ ...base, status: "overdue" }),
    ]);
    return {
      outstanding: dueAgg[0]?.total || 0,
      outstandingCount: dueAgg[0]?.count || 0,
      collected: paidAgg[0]?.total || 0,
      collectedCount: paidAgg[0]?.count || 0,
      collectedThisMonth: monthAgg[0]?.total || 0,
      overdueCount,
    };
  }
}

export const billingRepository = new BillingRepository();
