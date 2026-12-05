import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

/** Configurable monthly per-goat package (e.g. ₹3500 / ₹4000 / ₹4500). */
const PackageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    monthlyAmount: { type: Number, required: true },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

/** One client-owned goat on a monthly package. */
const SubscriptionSchema = new mongoose.Schema(
  {
    goatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      required: true,
      index: true,
    },
    clientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    packageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Package",
      required: true,
    },
    packageName: { type: String, default: "" },
    monthlyAmount: { type: Number, required: true },
    startDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["active", "stopped"],
      default: "active",
      index: true,
    },
    stoppedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
// Only one active subscription per goat.
SubscriptionSchema.index(
  { goatId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "active" } },
);

const LineItemSchema = new mongoose.Schema(
  {
    goatId: { type: mongoose.Schema.Types.ObjectId, ref: "Goat" },
    goatName: { type: String, default: "" },
    packageName: { type: String, default: "" },
    amount: { type: Number, required: true },
  },
  { _id: true },
);

const InvoiceSchema = new mongoose.Schema(
  {
    // Unique per farm (compound index below).
    invoiceNo: { type: String, required: true, index: true },
    clientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    period: { type: String, required: true, index: true }, // YYYY-MM
    lineItems: { type: [LineItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["due", "paid", "overdue", "cancelled"],
      default: "due",
      index: true,
    },
    issuedAt: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    paidAt: { type: Date, default: null },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    reminderSent: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);
// One invoice per client per period.
InvoiceSchema.index({ clientUserId: 1, period: 1 }, { unique: true });
InvoiceSchema.index({ farmId: 1, invoiceNo: 1 }, { unique: true });

const PaymentSchema = new mongoose.Schema(
  {
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true,
    },
    clientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    amount: { type: Number, required: true },
    method: {
      type: String,
      enum: ["razorpay", "cash", "upi", "bank"],
      default: "razorpay",
    },
    status: {
      type: String,
      enum: ["success", "failed", "pending"],
      default: "success",
    },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    // Finance ledger transaction posted for this payment — used to reverse it.
    financeTxId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      default: null,
    },
    reversed: { type: Boolean, default: false, index: true },
    paidAt: { type: Date, default: Date.now },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);
// Dedupe successful Razorpay payments by gateway payment id.
PaymentSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayPaymentId: { $type: "string", $gt: "" },
    },
  },
);

// Farm-owned: adds farmId and scopes every query to the current farm.
PackageSchema.plugin(tenantPlugin);
SubscriptionSchema.plugin(tenantPlugin);
InvoiceSchema.plugin(tenantPlugin);
PaymentSchema.plugin(tenantPlugin);

const PackageModel = mongoose.model("Package", PackageSchema);
const SubscriptionModel = mongoose.model(
  "AdPaliSubscription",
  SubscriptionSchema,
);
const InvoiceModel = mongoose.model("Invoice", InvoiceSchema);
const PaymentModel = mongoose.model("Payment", PaymentSchema);

export { PackageModel, SubscriptionModel, InvoiceModel, PaymentModel };
