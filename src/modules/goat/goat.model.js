import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

const WeightEntrySchema = new mongoose.Schema(
  {
    weightKg: { type: Number, required: true },
    recordedAt: { type: Date, default: Date.now },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    note: { type: String, default: "" },
  },
  { _id: true },
);

const GoatSchema = new mongoose.Schema(
  {
    // Human-friendly identity (auto-generated: G-0001) + QR payload token.
    // Unique per farm (see the compound index below), not across farms.
    goatId: { type: String, required: true, index: true },
    qrToken: { type: String, required: true, unique: true, index: true },
    earTagNo: { type: String, default: "", trim: true, index: true },

    name: { type: String, default: "", trim: true },
    breed: { type: String, default: "", trim: true, index: true },
    color: { type: String, default: "" },
    gender: {
      type: String,
      enum: ["male", "female"],
      required: true,
      index: true,
    },
    dateOfBirth: { type: Date, default: null },
    photo: { type: String, default: "" },

    purchasePrice: { type: Number, default: 0 },
    currentValue: { type: Number, default: 0 },

    weightHistory: { type: [WeightEntrySchema], default: [] },

    // Ownership — Farm-owned, or an Ad Pali client's goat reared by the farm.
    ownership: {
      type: {
        type: String,
        enum: ["farm", "client"],
        default: "farm",
        index: true,
      },
      clientUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
        index: true,
      },
      clientName: { type: String, default: "" },
    },

    // Lineage (links to other goats)
    sireId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      default: null,
    }, // father
    damId: { type: mongoose.Schema.Types.ObjectId, ref: "Goat", default: null }, // mother

    status: {
      type: String,
      enum: ["active", "sold", "deceased", "transferred"],
      default: "active",
      index: true,
    },
    healthStatus: {
      type: String,
      enum: ["healthy", "under_treatment", "critical", "recovered"],
      default: "healthy",
    },
    notes: { type: String, default: "" },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

GoatSchema.index({ "ownership.type": 1, status: 1, isDeleted: 1 });
GoatSchema.index({ farmId: 1, goatId: 1 }, { unique: true });

GoatSchema.virtual("latestWeight").get(function () {
  if (!this.weightHistory?.length) return null;
  return this.weightHistory[this.weightHistory.length - 1].weightKg;
});

// Farm-owned: adds farmId and scopes every query to the current farm.
GoatSchema.plugin(tenantPlugin);

const GoatModel = mongoose.model("Goat", GoatSchema);

export { GoatModel };
