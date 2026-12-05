import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

export const EXPENSE_CATEGORIES = [
  "feed",
  "medicine",
  "transport",
  "utilities",
  "salary",
  "equipment",
  "other",
];
export const INCOME_CATEGORIES = [
  "goat_sale",
  "adpali_fee",
  "milk",
  "manure",
  "breeding",
  "other",
];

const TransactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["income", "expense"],
      required: true,
      index: true,
    },
    category: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now, index: true },
    description: { type: String, default: "" },
    paymentMethod: { type: String, default: "" }, // cash, upi, bank, razorpay

    // Optional links for attribution + per-goat profitability.
    relatedGoat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      default: null,
      index: true,
    },
    relatedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      default: null,
    },
    relatedClient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    relatedSale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
      default: null,
    },
    relatedInvoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },

    // Where it came from: manual, sale, adpali, salary.
    source: { type: String, default: "manual", index: true },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

TransactionSchema.index({ type: 1, category: 1, date: -1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
TransactionSchema.plugin(tenantPlugin);

const TransactionModel = mongoose.model("Transaction", TransactionSchema);

export { TransactionModel };
