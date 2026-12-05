import { billingRepository } from "./billing.repository.js";
import { runGlobal, runWithFarm } from "../../config/tenantContext.js";
import { financeService } from "../finance/finance.service.js";
import { notificationService } from "../notification/notification.service.js";
import { getNextSequence } from "../common/counter.model.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";
import { env } from "../../config/env.js";

/**
 * Posts an Ad Pali invoice payment to the finance ledger as income.
 * Returns the created Transaction so the caller can store its _id on the
 * Payment (enables later reversal).
 */
async function postAdpaliIncome(invoice, method, recordedBy, amount) {
  return await financeService.record({
    type: "income",
    category: "adpali_fee",
    amount: amount ?? invoice.total,
    description: `Ad Pali ${invoice.invoiceNo} (${invoice.period})`,
    relatedClient: invoice.clientUserId?._id || invoice.clientUserId,
    relatedInvoice: invoice._id,
    source: "adpali",
    paymentMethod: method,
    recordedBy: recordedBy || null,
  });
}
import {
  createOrder,
  verifyPaymentSignature,
  isRazorpayConfigured,
} from "./razorpay.service.js";

function monthKey(d = new Date()) {
  return d.toISOString().slice(0, 7);
}

class BillingService {
  // ---- Packages ----
  async createPackage(payload) {
    return await billingRepository.createPackage({
      name: payload.name,
      monthlyAmount: payload.monthlyAmount,
      description: payload.description || "",
      isActive: payload.isActive ?? true,
    });
  }
  async listPackages(includeInactive) {
    return await billingRepository.listPackages(includeInactive);
  }
  async updatePackage(id, patch) {
    const pkg = await billingRepository.findPackage(id);
    if (!pkg) throw new AppError("Package not found", 404);
    const update = {};
    for (const f of ["name", "monthlyAmount", "description", "isActive"]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    // B7: block deactivating a package that active subscriptions still use.
    if (update.isActive === false && pkg.isActive) {
      const inUse = await billingRepository.hasActiveSubscriptionForPackage(id);
      if (inUse) {
        throw new AppError(
          "Package is in use by active subscriptions and cannot be deactivated",
          409,
        );
      }
    }
    return await billingRepository.updatePackage(id, update);
  }

  // ---- Invoice generation ----
  /**
   * Generates monthly invoices for a period (YYYY-MM). One invoice per client
   * summing each of their goats' active package amounts. Idempotent: skips a
   * client that already has an invoice for the period.
   */
  async generateForPeriod(period = monthKey(), dueInDays = 7) {
    const subs = await billingRepository.activeSubscriptions();
    // group by client
    const byClient = new Map();
    for (const s of subs) {
      const cid = String(s.clientUserId);
      if (!byClient.has(cid)) byClient.set(cid, []);
      byClient.get(cid).push(s);
    }

    let created = 0;
    let skipped = 0;
    const dueDate = new Date(Date.now() + dueInDays * 24 * 60 * 60 * 1000);

    for (const [clientUserId, clientSubs] of byClient.entries()) {
      const existing = await billingRepository.findInvoiceByClientPeriod(
        clientUserId,
        period,
      );
      if (existing) {
        skipped++;
        continue;
      }
      const lineItems = clientSubs.map((s) => ({
        goatId: s.goatId?._id || s.goatId,
        goatName: s.goatId?.name || s.goatId?.goatId || "",
        packageName: s.packageName,
        amount: s.monthlyAmount,
      }));
      const total = lineItems.reduce((sum, li) => sum + li.amount, 0);
      const seq = await getNextSequence("invoice");
      const invoiceNo = `INV-${String(seq).padStart(4, "0")}`;
      await billingRepository.createInvoice({
        invoiceNo,
        clientUserId,
        period,
        lineItems,
        subtotal: total,
        total,
        dueDate,
      });
      notificationService.send({
        userId: clientUserId,
        type: "payment_reminder",
        title: `New invoice ${invoiceNo}`,
        message: `Your Ad Pali bill for ${period} is ₹${total.toLocaleString("en-IN")}, due ${dueDate.toDateString()}.`,
        channels: ["in_app", "whatsapp", "email"],
        data: { period, total },
      });
      created++;
    }
    return { period, created, skipped, clients: byClient.size };
  }

  // ---- Invoice reads ----
  async listInvoices(params, actor) {
    if (actor.role === ROLES.CLIENT) {
      params = { ...params, clientUserId: actor.id };
    }
    return await billingRepository.listInvoices(params);
  }

  async getInvoice(id, actor) {
    const inv = await billingRepository.findInvoiceById(id);
    if (!inv) throw new AppError("Invoice not found", 404);
    if (
      actor.role === ROLES.CLIENT &&
      String(inv.clientUserId._id || inv.clientUserId) !== String(actor.id)
    ) {
      throw new AppError("Invoice not found", 404);
    }
    const payments = await billingRepository.paymentsForInvoice(id);
    return { invoice: inv, payments };
  }

  // ---- Payment flow (Razorpay) ----
  async startPayment(id, actor) {
    const { invoice } = await this.getInvoice(id, actor);
    if (invoice.status === "paid")
      throw new AppError("Invoice already paid", 400);
    const order = await createOrder({
      amountRupees: invoice.total,
      receipt: invoice.invoiceNo,
    });
    await billingRepository.updateInvoice(id, {
      razorpayOrderId: order.orderId,
    });
    return { invoice, order, razorpayConfigured: isRazorpayConfigured() };
  }

  async confirmPayment(id, payload, actor) {
    const { invoice } = await this.getInvoice(id, actor);
    if (invoice.status === "paid") return invoice;

    // B4: fail closed. A client-callable confirm must only post income on a
    // verified gateway result.
    if (!isRazorpayConfigured()) {
      if (env.NODE_ENV === "production") {
        throw new AppError(
          "Online payment is not available. Please contact the farm to pay.",
          403,
        );
      }
      // Non-production with no gateway: still require a webhook-driven flip.
      throw new AppError(
        "Razorpay is not configured — confirm via webhook is unavailable in this environment.",
        400,
      );
    }
    // B4: when configured, require non-empty signature fields.
    const orderId = payload.razorpayOrderId || invoice.razorpayOrderId;
    if (!orderId || !payload.razorpayPaymentId || !payload.razorpaySignature) {
      throw new AppError("Missing payment verification details", 400);
    }
    const ok = verifyPaymentSignature({
      orderId,
      paymentId: payload.razorpayPaymentId,
      signature: payload.razorpaySignature,
    });
    if (!ok) throw new AppError("Payment verification failed", 400);

    return await this.applyPaidGatewayResult(invoice, {
      razorpayOrderId: orderId,
      razorpayPaymentId: payload.razorpayPaymentId,
      recordedBy: actor.id,
    });
  }

  /**
   * B5: atomically flip an invoice to paid (only once), create a deduped
   * Payment, and post finance income — shared by verified confirm + webhook.
   */
  async applyPaidGatewayResult(
    invoice,
    { razorpayOrderId, razorpayPaymentId, recordedBy },
  ) {
    // Dedupe by gateway payment id before doing anything.
    if (razorpayPaymentId) {
      const existing =
        await billingRepository.paymentByRazorpayId(razorpayPaymentId);
      if (existing) {
        return await billingRepository.findInvoiceById(invoice._id);
      }
    }

    const updated = await billingRepository.markPaidIfNotPaid(invoice._id, {
      razorpayPaymentId: razorpayPaymentId || "",
    });
    // Lost the race (already paid by the other channel) → don't double-post.
    if (!updated) return await billingRepository.findInvoiceById(invoice._id);

    const tx = await postAdpaliIncome(updated, "razorpay", recordedBy || null);
    await billingRepository.createPayment({
      invoiceId: updated._id,
      clientUserId: updated.clientUserId._id || updated.clientUserId,
      amount: updated.total,
      method: "razorpay",
      status: "success",
      razorpayOrderId: razorpayOrderId || updated.razorpayOrderId || "",
      razorpayPaymentId: razorpayPaymentId || "",
      financeTxId: tx?._id || null,
      recordedBy: recordedBy || null,
    });
    return updated;
  }

  /** Manager records an offline (cash/upi/bank) payment. */
  async recordOfflinePayment(id, payload, actor) {
    const inv = await billingRepository.findInvoiceById(id);
    if (!inv) throw new AppError("Invoice not found", 404);
    if (inv.status === "paid") throw new AppError("Invoice already paid", 400);
    // B3: reconcile — no partial offline payments.
    const amount = payload.amount ?? inv.total;
    if (amount !== inv.total) {
      throw new AppError(
        `Offline payment must equal the invoice total (₹${inv.total}). Partial payments are not supported.`,
        400,
      );
    }
    // B5: atomic flip so a concurrent confirm/webhook can't double-post.
    const updated = await billingRepository.markPaidIfNotPaid(id, {});
    if (!updated) throw new AppError("Invoice already paid", 400);

    const tx = await postAdpaliIncome(
      updated,
      payload.method || "cash",
      actor.id,
    );
    await billingRepository.createPayment({
      invoiceId: id,
      clientUserId: updated.clientUserId._id || updated.clientUserId,
      amount: updated.total,
      method: payload.method || "cash",
      status: "success",
      financeTxId: tx?._id || null,
      recordedBy: actor.id,
    });
    return updated;
  }

  /** Razorpay webhook: payment captured → mark the matching invoice paid. */
  async handleWebhook(event) {
    const entity = event?.payload?.payment?.entity;
    if (!entity) return { handled: false };
    const orderId = entity.order_id;
    if (!orderId) return { handled: false };
    const { InvoiceModel } = await import("./billing.model.js");
    // Razorpay doesn't know about farms: find the invoice across farms, then
    // record the payment inside the invoice's own farm.
    const found = await runGlobal(() =>
      InvoiceModel.findOne(
        { razorpayOrderId: orderId, isDeleted: false },
        { _id: 1, farmId: 1 },
      ).lean(),
    );
    if (!found) return { handled: false };
    return await runWithFarm(found.farmId, async () => {
      const invoice = await InvoiceModel.findOne({
        _id: found._id,
        isDeleted: false,
      }).populate("clientUserId", "firstName lastName email phone");
      if (!invoice || invoice.status === "paid") return { handled: false };
      const updated = await this.applyPaidGatewayResult(invoice, {
        razorpayOrderId: orderId,
        razorpayPaymentId: entity.id,
        recordedBy: null,
      });
      return { handled: updated?.status === "paid" };
    });
  }

  // ---- Admin invoice corrections (B1) ----
  /** Cancel an unpaid invoice. */
  async cancelInvoice(id) {
    const inv = await billingRepository.findInvoiceById(id);
    if (!inv) throw new AppError("Invoice not found", 404);
    if (inv.status === "paid") {
      throw new AppError(
        "A paid invoice cannot be cancelled. Reverse the payment first.",
        400,
      );
    }
    if (inv.status === "cancelled") return inv;
    const updated = await billingRepository.cancelInvoice(id);
    if (!updated) throw new AppError("Invoice could not be cancelled", 400);
    return updated;
  }

  /** Fix line items / total on a not-yet-paid invoice. */
  async updateInvoice(id, patch) {
    const inv = await billingRepository.findInvoiceById(id);
    if (!inv) throw new AppError("Invoice not found", 404);
    if (inv.status === "paid") {
      throw new AppError("A paid invoice cannot be edited", 400);
    }
    const update = {};
    if (typeof patch.lineItems !== "undefined") {
      update.lineItems = patch.lineItems;
      const computed = patch.lineItems.reduce((sum, li) => sum + li.amount, 0);
      update.subtotal = computed;
      update.total = computed;
    }
    if (typeof patch.total !== "undefined") {
      update.total = patch.total;
      if (typeof update.subtotal === "undefined") update.subtotal = patch.total;
    }
    if (typeof patch.dueDate !== "undefined") update.dueDate = patch.dueDate;
    return await billingRepository.updateInvoice(id, update);
  }

  // ---- Payment reversal (B2) ----
  async reversePayment(invoiceId, actor) {
    const inv = await billingRepository.findInvoiceById(invoiceId);
    if (!inv) throw new AppError("Invoice not found", 404);
    if (inv.status !== "paid") {
      throw new AppError("Invoice is not paid — nothing to reverse", 400);
    }
    const payment =
      await billingRepository.successfulPaymentForInvoice(invoiceId);
    if (!payment) {
      throw new AppError("No successful payment found for this invoice", 404);
    }
    if (payment.financeTxId) {
      await financeService.reverse(payment.financeTxId, {
        actorId: actor.id,
        reason: `Reversal of ${inv.invoiceNo} payment`,
      });
    }
    await billingRepository.markPaymentReversed(payment._id);
    return await billingRepository.reopenInvoice(invoiceId);
  }

  async myPayments(clientUserId) {
    return await billingRepository.paymentsForClient(clientUserId);
  }

  async stats(actor) {
    const scope = actor.role === ROLES.CLIENT ? { clientUserId: actor.id } : {};
    return await billingRepository.stats(scope);
  }

  async runReminders() {
    const flipped = await billingRepository.markOverdue();
    const overdue = await billingRepository.overdueNotReminded();
    for (const inv of overdue) {
      notificationService.send({
        userId: inv.clientUserId,
        type: "payment_reminder",
        title: `Payment overdue — ${inv.invoiceNo}`,
        message: `Your Ad Pali bill of ₹${inv.total.toLocaleString("en-IN")} for ${inv.period} is overdue. Please pay at the earliest.`,
        channels: ["in_app", "whatsapp", "email"],
        priority: "high",
        data: { invoiceId: String(inv._id), total: inv.total },
      });
      await billingRepository.markReminded(inv._id);
    }
    return { flippedToOverdue: flipped, reminded: overdue.length };
  }
}

export const billingService = new BillingService();
