import { randomUUID } from "crypto";
import QRCode from "qrcode";
import { goatRepository } from "./goat.repository.js";
import { userRepository } from "../user/user.repository.js";
import { getNextSequence } from "../common/counter.model.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

class GoatService {
  async register(payload, actorId) {
    const seq = await getNextSequence("goat");
    const goatId = `G-${String(seq).padStart(4, "0")}`;
    const qrToken = randomUUID();

    const ownership = await this.resolveOwnership(payload.ownership);

    const initialWeights = [];
    if (typeof payload.weightKg === "number") {
      initialWeights.push({ weightKg: payload.weightKg, recordedBy: actorId });
    }

    return await goatRepository.create({
      goatId,
      qrToken,
      earTagNo: payload.earTagNo || "",
      name: payload.name || "",
      breed: payload.breed || "",
      color: payload.color || "",
      gender: payload.gender,
      dateOfBirth: payload.dateOfBirth || null,
      photo: payload.photo || "",
      purchasePrice: payload.purchasePrice || 0,
      currentValue: payload.currentValue || payload.purchasePrice || 0,
      weightHistory: initialWeights,
      ownership,
      sireId: payload.sireId || null,
      damId: payload.damId || null,
      notes: payload.notes || "",
    });
  }

  async resolveOwnership(ownership) {
    if (!ownership || ownership.type === "farm") {
      return { type: "farm", clientUserId: null, clientName: "" };
    }
    // client ownership — must point to an existing client user
    const client = await userRepository.findById(ownership.clientUserId);
    if (!client || client.role !== ROLES.CLIENT) {
      throw new AppError("Ad Pali client not found", 400);
    }
    return {
      type: "client",
      clientUserId: client._id,
      clientName: `${client.firstName} ${client.lastName}`.trim(),
    };
  }

  /** Enforces that a client can only ever see their own goats. */
  assertCanView(goat, actor) {
    if (actor.role === ROLES.CLIENT) {
      const owns =
        goat.ownership?.type === "client" &&
        String(
          goat.ownership?.clientUserId?._id || goat.ownership?.clientUserId,
        ) === String(actor.id);
      if (!owns) throw new AppError("Goat not found", 404);
    }
  }

  async getById(id, actor) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    this.assertCanView(goat, actor);
    return goat;
  }

  async getByQrToken(qrToken, actor) {
    const goat = await goatRepository.findByQrToken(qrToken);
    if (!goat) throw new AppError("Goat not found", 404);
    this.assertCanView(goat, actor);
    return goat;
  }

  async list(params, actor) {
    // Clients are always scoped to their own goats.
    if (actor.role === ROLES.CLIENT) {
      params = { ...params, ownershipType: "client", clientUserId: actor.id };
    }
    return await goatRepository.list(params);
  }

  async update(id, patch, actor) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    this.assertCanView(goat, actor);

    const update = {};
    const fields = [
      "name",
      "earTagNo",
      "breed",
      "color",
      "gender",
      "dateOfBirth",
      "photo",
      "purchasePrice",
      "currentValue",
      "sireId",
      "damId",
      "status",
      "notes",
    ];
    for (const f of fields)
      if (typeof patch[f] !== "undefined") update[f] = patch[f];

    if (patch.ownership) {
      update.ownership = await this.resolveOwnership(patch.ownership);
    }
    return await goatRepository.updateById(id, update);
  }

  async addWeight(id, { weightKg, note }, actor) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    const updated = await goatRepository.addWeight(id, {
      weightKg,
      note: note || "",
      recordedBy: actor.id,
    });
    return updated;
  }

  async remove(id) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    await goatRepository.softDelete(id);
    return { message: "Goat removed" };
  }

  /** Returns a PNG data URL encoding a deep link to the goat passport. */
  async qrImage(id, actor) {
    const goat = await this.getById(id, actor);
    const payload = `goatfarm://goat/${goat.qrToken}`;
    const dataUrl = await QRCode.toDataURL(payload, {
      width: 512,
      margin: 1,
      color: { dark: "#0A1E10", light: "#FFFFFF" },
    });
    return { goatId: goat.goatId, qrToken: goat.qrToken, payload, dataUrl };
  }

  async stats(actor) {
    const scope =
      actor.role === ROLES.CLIENT
        ? { "ownership.type": "client", "ownership.clientUserId": actor.id }
        : {};
    return await goatRepository.stats(scope);
  }
}

export const goatService = new GoatService();
