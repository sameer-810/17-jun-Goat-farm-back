import crypto from "crypto";
import { FarmModel } from "./farm.model.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

// No 0/O or 1/I/L, so a code read out over the phone can't be mistyped.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

function randomJoinCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function normaliseJoinCode(code) {
  return String(code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

async function uniqueJoinCode() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomJoinCode();
    const taken = await FarmModel.exists({ joinCode: code });
    if (!taken) return code;
  }
  throw new AppError("Could not create a join code, please try again", 500);
}

/** Owners and managers may see and share the join code. */
function canSeeJoinCode(role) {
  return role === ROLES.OWNER || role === ROLES.MANAGER;
}

function toFarmDto(farm, viewerRole) {
  if (!farm) return null;
  const dto = { id: String(farm._id), name: farm.name };
  if (canSeeJoinCode(viewerRole)) dto.joinCode = farm.joinCode;
  return dto;
}

const farmService = {
  async create({ name, ownerUserId = null }) {
    const joinCode = await uniqueJoinCode();
    return await FarmModel.create({ name: name.trim(), joinCode, ownerUserId });
  },

  async getById(id) {
    if (!id) return null;
    return await FarmModel.findOne({ _id: id, isDeleted: false });
  },

  async getByJoinCode(code) {
    const joinCode = normaliseJoinCode(code);
    if (!joinCode) return null;
    return await FarmModel.findOne({ joinCode, isDeleted: false });
  },

  /** The farm new sign-ups join when an older app version sends no choice. */
  async getDefault() {
    return await FarmModel.findOne({ isDeleted: false }).sort({ createdAt: 1 });
  },

  async setOwner(farmId, ownerUserId) {
    return await FarmModel.findByIdAndUpdate(
      farmId,
      { ownerUserId },
      { new: true },
    );
  },

  async rename(farmId, name) {
    const farm = await FarmModel.findOneAndUpdate(
      { _id: farmId, isDeleted: false },
      { name: name.trim() },
      { new: true },
    );
    if (!farm) throw new AppError("Farm not found", 404);
    return farm;
  },

  async regenerateJoinCode(farmId) {
    const joinCode = await uniqueJoinCode();
    const farm = await FarmModel.findOneAndUpdate(
      { _id: farmId, isDeleted: false },
      { joinCode },
      { new: true },
    );
    if (!farm) throw new AppError("Farm not found", 404);
    return farm;
  },

  /** Used only when sign-up fails after the farm was created. */
  async removeUnused(farmId) {
    await FarmModel.deleteOne({ _id: farmId, ownerUserId: null });
  },
};

export { farmService, toFarmDto, normaliseJoinCode, canSeeJoinCode };
