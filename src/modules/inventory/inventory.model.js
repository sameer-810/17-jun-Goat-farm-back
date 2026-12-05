import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

export const INVENTORY_CATEGORIES = [
  "feed",
  "medicine",
  "equipment",
  "supplement",
  "mineral",
  "other",
];

const InventoryItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    category: {
      type: String,
      enum: INVENTORY_CATEGORIES,
      default: "feed",
      index: true,
    },
    unit: { type: String, default: "kg" }, // kg, litre, bag, piece, dose, sack
    currentStock: { type: Number, default: 0 },
    minStock: { type: Number, default: 0 }, // reorder threshold
    costPerUnit: { type: Number, default: 0 },
    supplier: { type: String, default: "" },
    notes: { type: String, default: "" },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

InventoryItemSchema.index({ category: 1, isDeleted: 1 });

const StockMovementSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InventoryItem",
      required: true,
      index: true,
    },
    type: { type: String, enum: ["in", "out", "adjust"], required: true },
    quantity: { type: Number, required: true }, // signed delta actually applied
    balanceAfter: { type: Number, required: true },
    reason: { type: String, default: "" },
    relatedGoat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      default: null,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // Set when this movement compensates (reverses) an earlier one.
    reversalOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StockMovement",
      default: null,
      index: true,
    },
  },
  { timestamps: true },
);

StockMovementSchema.index({ itemId: 1, createdAt: -1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
InventoryItemSchema.plugin(tenantPlugin);
StockMovementSchema.plugin(tenantPlugin);

const InventoryItemModel = mongoose.model("InventoryItem", InventoryItemSchema);
const StockMovementModel = mongoose.model("StockMovement", StockMovementSchema);

export { InventoryItemModel, StockMovementModel };
