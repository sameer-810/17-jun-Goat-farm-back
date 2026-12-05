import mongoose from "mongoose";

/**
 * A farm is the tenant: every farm-owned record carries its `farmId`
 * (see config/tenantPlugin.js), and every user belongs to exactly one farm.
 *
 * `joinCode` is the short code an owner shares so clients can sign up into
 * this farm ("Join a farm" on the sign-up screen).
 */
const FarmSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    joinCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

FarmSchema.index({ joinCode: 1 }, { unique: true });

const FarmModel = mongoose.model("Farm", FarmSchema);

export { FarmModel };
