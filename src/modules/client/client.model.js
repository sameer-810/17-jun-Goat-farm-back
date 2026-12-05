import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

/**
 * Ad Pali client profile — KYC + agreement + billing details for a User
 * whose role is "client". The login account (User) remains the client
 * identity used everywhere (goat ownership, portal scoping); this profile
 * holds the extra onboarding data.
 */
const DocSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    label: { type: String, default: "" },
  },
  { _id: true },
);

const ClientProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    kycType: {
      type: String,
      enum: ["aadhaar", "pan", "other", ""],
      default: "",
    },
    kycNumber: { type: String, default: "" },
    kycDocs: { type: [DocSchema], default: [] },
    agreementUrl: { type: String, default: "" },
    agreementSignedAt: { type: Date, default: null },
    address: {
      line: { type: String, default: "" },
      city: { type: String, default: "" },
      state: { type: String, default: "" },
      pincode: { type: String, default: "" },
    },
    notes: { type: String, default: "" },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Farm-owned: adds farmId and scopes every query to the current farm.
ClientProfileSchema.plugin(tenantPlugin);

const ClientProfileModel = mongoose.model("ClientProfile", ClientProfileSchema);

export { ClientProfileModel };
