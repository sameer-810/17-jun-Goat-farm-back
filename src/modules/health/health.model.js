import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

export const HEALTH_TYPES = [
  "diagnosis",
  "treatment",
  "vaccination",
  "deworming",
  "checkup",
  "prescription",
  "note",
];

// vaccination/deworming can be scheduled for the future (calendar + reminders).
export const SCHEDULABLE_TYPES = ["vaccination", "deworming"];

const AttachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, default: "image" },
  },
  { _id: true },
);

const HealthRecordSchema = new mongoose.Schema(
  {
    goatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      required: true,
      index: true,
    },
    type: { type: String, enum: HEALTH_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },

    // Treatment / prescription details
    medicine: { type: String, default: "" },
    dosage: { type: String, default: "" },
    vetNotes: { type: String, default: "" },

    // Health status this record applies to the goat (optional).
    appliedHealthStatus: {
      type: String,
      enum: ["healthy", "under_treatment", "critical", "recovered", null],
      default: null,
    },

    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Lifecycle: a completed event has performedAt set; a scheduled
    // vaccination/deworming has dueDate set and status "scheduled".
    status: {
      type: String,
      enum: ["completed", "scheduled", "overdue", "cancelled"],
      default: "completed",
      index: true,
    },
    performedAt: { type: Date, default: null },
    dueDate: { type: Date, default: null, index: true },
    completedAt: { type: Date, default: null },

    reminderSent: { type: Boolean, default: false },
    attachments: { type: [AttachmentSchema], default: [] },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

HealthRecordSchema.index({ goatId: 1, createdAt: -1 });
HealthRecordSchema.index({ status: 1, dueDate: 1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
HealthRecordSchema.plugin(tenantPlugin);

const HealthRecordModel = mongoose.model("HealthRecord", HealthRecordSchema);

export { HealthRecordModel };
