import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

const ActivityLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    userRole: { type: String, default: "" },
    action: { type: String, required: true, index: true }, // e.g. "auth.login"
    entityType: { type: String, default: "" }, // e.g. "User", "Goat"
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    description: { type: String, default: "" },
    metadata: { type: Object, default: {} },
    ipAddress: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true },
);

ActivityLogSchema.index({ createdAt: -1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
ActivityLogSchema.plugin(tenantPlugin);

const ActivityLogModel = mongoose.model("ActivityLog", ActivityLogSchema);

export { ActivityLogModel };
