import mongoose from "mongoose";
import { tenantPlugin } from "../../config/tenantPlugin.js";
import { ROLE_VALUES, PERMISSIONS } from "../../config/roles.js";

const PERMISSION_VALUES = Object.values(PERMISSIONS);

const UserSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: "", trim: true },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    phone: { type: String, trim: true, default: "", index: true },
    passwordHash: { type: String, required: true },
    avatar: { type: String, default: "" },

    role: {
      type: String,
      enum: ROLE_VALUES,
      required: true,
      index: true,
    },
    // Additive / subtractive permission overrides on top of the role defaults.
    permissions: [{ type: String, enum: PERMISSION_VALUES }],
    deniedPermissions: [{ type: String, enum: PERMISSION_VALUES }],

    // For role === "client": links the login account to its Ad Pali client
    // profile, so the portal can scope every query to that client's goats.
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdPaliClient",
      default: null,
      index: true,
    },
    // For role === "worker"/"vet"/"manager": links to a staff profile.
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      default: null,
    },

    language: { type: String, enum: ["en", "hi"], default: "en" },
    currency: { type: String, default: "INR" },
    timezone: { type: String, default: "Asia/Kolkata" },

    // Security
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, default: null },
    passwordResetToken: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null },
    refreshToken: { type: String, default: null },
    lastLoginAt: { type: Date, default: null },

    // Login OTP (optional second factor / passwordless assist)
    otpCode: { type: String, default: null },
    otpExpires: { type: Date, default: null },

    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

UserSchema.index(
  { email: 1, isDeleted: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } },
);
UserSchema.index({ role: 1, isActive: 1, isDeleted: 1 });

// Farm-owned: adds farmId and scopes every query to the current farm.
UserSchema.plugin(tenantPlugin);

const UserModel = mongoose.model("User", UserSchema);

export { UserModel };
