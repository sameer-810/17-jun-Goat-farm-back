import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

const ProofSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ["image", "video"], default: "image" },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

export const TASK_TYPES = [
  "feed_am",
  "feed_pm",
  "water",
  "clean",
  "weigh",
  "medicate",
  "health_check",
  "other",
];

const TaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: TASK_TYPES, default: "other", index: true },
    description: { type: String, default: "" },

    // Optional goat link — pen/herd-level tasks (e.g. clean shed) have none.
    goatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goat",
      default: null,
      index: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    dueDate: { type: Date, required: true, index: true },
    priority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },

    status: {
      type: String,
      enum: ["pending", "in_progress", "submitted", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    proof: { type: [ProofSchema], default: [] },
    workerNote: { type: String, default: "" },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: "" },

    // Approved proof of a client-owned goat's task can be surfaced in that
    // client's portal gallery (Phase 6). Flag set on approval.
    publishedToClient: { type: Boolean, default: false },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

TaskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });
TaskSchema.index({ status: 1, dueDate: 1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
TaskSchema.plugin(tenantPlugin);

const TaskModel = mongoose.model("Task", TaskSchema);

export { TaskModel };
