import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";

const StaffSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    designation: {
      type: String,
      enum: ["worker", "vet", "helper", "manager", "guard"],
      default: "worker",
    },
    phone: { type: String, default: "", trim: true },
    photo: { type: String, default: "" },
    // Optional link to a login account (User with matching role).
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    joinDate: { type: Date, default: Date.now },
    salaryAmount: { type: Number, default: 0 }, // monthly salary
    salaryCycle: {
      type: String,
      enum: ["monthly", "weekly", "daily"],
      default: "monthly",
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
    notes: { type: String, default: "" },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const AttendanceSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
      index: true,
    },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    status: {
      type: String,
      enum: ["present", "absent", "half_day", "leave"],
      required: true,
    },
    note: { type: String, default: "" },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);
AttendanceSchema.index({ staffId: 1, date: 1 }, { unique: true });

const SalaryRecordSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
      index: true,
    },
    month: { type: String, required: true, index: true }, // YYYY-MM
    amount: { type: Number, required: true },
    status: { type: String, enum: ["pending", "paid"], default: "paid" },
    paidDate: { type: Date, default: Date.now },
    note: { type: String, default: "" },
    financePosted: { type: Boolean, default: false }, // guards double finance entry
    financeTxId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      default: null,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);
SalaryRecordSchema.index({ staffId: 1, month: 1 }, { unique: true });

// Farm-owned: adds farmId and scopes every query to the current farm.
StaffSchema.plugin(tenantPlugin);
AttendanceSchema.plugin(tenantPlugin);
SalaryRecordSchema.plugin(tenantPlugin);

const StaffModel = mongoose.model("Staff", StaffSchema);
const AttendanceModel = mongoose.model("Attendance", AttendanceSchema);
const SalaryRecordModel = mongoose.model("SalaryRecord", SalaryRecordSchema);

export { StaffModel, AttendanceModel, SalaryRecordModel };
