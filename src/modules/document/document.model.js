import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

export const DOCUMENT_TYPES = [
  "agreement",
  "ownership_certificate",
  "vaccination_certificate",
  "medical_report",
  "purchase_bill",
  "kyc",
  "other",
];

const DocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: DOCUMENT_TYPES, default: "other", index: true },
    url: { type: String, required: true },
    mimeType: { type: String, default: "" },

    relatedGoat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      default: null,
      index: true,
    },
    relatedClient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    notes: { type: String, default: "" },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Farm-owned: adds farmId and scopes every query to the current farm.
DocumentSchema.plugin(tenantPlugin);

const DocumentModel = mongoose.model("Document", DocumentSchema);

export { DocumentModel };
