import { billingRepository } from "./billing.repository.js";
import { financeService } from "../finance/finance.service.js";
import { notificationService } from "../notification/notification.service.js";
import { getNextSequence } from "../common/counter.model.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

/** Posts an Ad Pali invoice payment to the finance ledger as income. */
async function postAdpaliIncome(invoice, method, recordedBy) {
  await financeService.record({
    type: "income",
    category: "adpali_fee",
    amount: invoice.total,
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

    const ok = verifyPaymentSignature({
      orderId: payload.razorpayOrderId || invoice.razorpayOrderId,
      paymentId: payload.razorpayPaymentId,
      signature: payload.razorpaySignature,
    });
    if (!ok) throw new AppError("Payment verification failed", 400);

    const updated = await billingRepository.updateInvoice(id, {
      status: "paid",
      paidAt: new Date(),
      razorpayPaymentId: payload.razorpayPaymentId || "",
    });
    await billingRepository.createPayment({
      invoiceId: id,
      clientUserId: invoice.clientUserId._id || invoice.clientUserId,
      amount: invoice.total,
      method: "razorpay",
      status: "success",
      razorpayOrderId: payload.razorpayOrderId || invoice.razorpayOrderId,
      razorpayPaymentId: payload.razorpayPaymentId || "",
      recordedBy: actor.id,
    });
    await postAdpaliIncome(invoice, "razorpay", actor.id);
    return updated;
  }

  /** Manager records an offline (cash/upi/bank) payment. */
  async recordOfflinePayment(id, payload, actor) {
    const inv = await billingRepository.findInvoiceById(id);
    if (!inv) throw new AppError("Invoice not found", 404);
    if (inv.status === "paid") throw new AppError("Invoice already paid", 400);
    const updated = await billingRepository.updateInvoice(id, {
      status: "paid",
      paidAt: new Date(),
    });
    await billingRepository.createPayment({
      invoiceId: id,
      clientUserId: inv.clientUserId._id || inv.clientUserId,
      amount: payload.amount ?? inv.total,
      method: payload.method || "cash",
      status: "success",
      recordedBy: actor.id,
    });
    await postAdpaliIncome(inv, payload.method || "cash", actor.id);
    return updated;
  }

  /** Razorpay webhook: payment captured → mark the matching invoice paid. */
  async handleWebhook(event) {
    const entity = event?.payload?.payment?.entity;
    if (!entity) return { handled: false };
    const orderId = entity.order_id;
    if (!orderId) return { handled: false };
    const { InvoiceModel } = await import("./billing.model.js");
    const invoice = await InvoiceModel.findOne({
      razorpayOrderId: orderId,
      isDeleted: false,
    });
    if (!invoice || invoice.status === "paid") return { handled: false };
    invoice.status = "paid";
    invoice.paidAt = new Date();
    invoice.razorpayPaymentId = entity.id;
    await invoice.save();
    await billingRepository.createPayment({
      invoiceId: invoice._id,
      clientUserId: invoice.clientUserId,
      amount: invoice.total,
      method: "razorpay",
      status: "success",
      razorpayOrderId: orderId,
      razorpayPaymentId: entity.id,
    });
    await postAdpaliIncome(invoice, "razorpay", null);
    return { handled: true };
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
