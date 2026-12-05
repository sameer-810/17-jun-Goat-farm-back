import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

export const NOTIFICATION_TYPES = [
  "payment_reminder",
  "health_reminder",
  "low_stock",
  "task_update",
  "goat_update",
  "report",
  "system",
];

const NotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      default: "system",
      index: true,
    },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    data: { type: Object, default: {} },
    channels: { type: [String], default: ["in_app"] }, // in_app, email, whatsapp
    priority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
NotificationSchema.plugin(tenantPlugin);

const NotificationModel = mongoose.model("Notification", NotificationSchema);

export { NotificationModel };
