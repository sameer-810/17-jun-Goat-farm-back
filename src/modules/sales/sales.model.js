import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

const BuyerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "" },
    notes: { type: String, default: "" },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

const SaleSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, index: true }, // SALE-0001, unique per farm
    goatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      required: true,
      index: true,
    },
    goatCode: { type: String, default: "" },
    goatName: { type: String, default: "" },

    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Buyer",
      default: null,
    },
    buyerName: { type: String, default: "" },
    buyerPhone: { type: String, default: "" },

    salePrice: { type: Number, required: true },
    saleDate: { type: Date, default: Date.now, index: true },
    paymentStatus: { type: String, enum: ["paid", "pending"], default: "paid" },
    paymentMethod: { type: String, default: "cash" },

    // Snapshot of profitability at sale time (farm-owned goats only).
    wasClientOwned: { type: Boolean, default: false },
    purchasePrice: { type: Number, default: 0 },
    recordedCosts: { type: Number, default: 0 },
    profit: { type: Number, default: 0 },

    notes: { type: String, default: "" },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Finance ledger transaction posted for this sale — used to reverse it.
    financeTxId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      default: null,
    },

    // Void / soft-delete bookkeeping.
    voided: { type: Boolean, default: false, index: true },
    voidedAt: { type: Date, default: null },
    voidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

// Farm-owned: adds farmId and scopes every query to the current farm.
BuyerSchema.plugin(tenantPlugin);
SaleSchema.plugin(tenantPlugin);
SaleSchema.index({ farmId: 1, invoiceNo: 1 }, { unique: true });

const BuyerModel = mongoose.model("Buyer", BuyerSchema);
const SaleModel = mongoose.model("Sale", SaleSchema);

export { BuyerModel, SaleModel };
