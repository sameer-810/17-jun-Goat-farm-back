import { randomUUID } from "crypto";
import QRCode from "qrcode";
import { goatRepository } from "./goat.repository.js";
import { healthRepository } from "../health/health.repository.js";
import { userRepository } from "../user/user.repository.js";
import { getNextSequence } from "../common/counter.model.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

// Status state machine: only an active goat may transition, and only into a
// terminal state. Terminal goats (sold/deceased/transferred) cannot be revived
// or re-transitioned via the generic update path.
const TERMINAL_STATUSES = ["sold", "deceased", "transferred"];
const ALLOWED_TRANSITIONS = Object.freeze({
  active: ["sold", "deceased", "transferred"],
  sold: [],
  deceased: [],
  transferred: [],
});
// Fields that may still be edited on a terminal goat (audit/annotation only).
const TERMINAL_EDITABLE_FIELDS = ["notes"];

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

    await this.validateLineage(
      { sireId: payload.sireId, damId: payload.damId },
      null,
    );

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

  /**
   * Validates sire/dam references when provided: each must exist, not be
   * soft-deleted, not be the goat itself, and match the expected gender
   * (sire=male, dam=female). `selfId` is the goat being edited (null on
   * register) so a goat can't be its own parent.
   */
  async validateLineage({ sireId, damId }, selfId) {
    const checks = [
      { id: sireId, gender: "male", label: "Sire" },
      { id: damId, gender: "female", label: "Dam" },
    ];
    for (const { id, gender, label } of checks) {
      if (!id) continue; // null/undefined clears or leaves unchanged — allowed
      if (selfId && String(id) === String(selfId)) {
        throw new AppError(`${label} cannot be the goat itself`, 400);
      }
      const ref = await goatRepository.findRefById(id);
      if (!ref) throw new AppError(`${label} goat not found`, 400);
      if (ref.gender !== gender) {
        throw new AppError(`${label} must be a ${gender} goat`, 400);
      }
    }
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

    // Collect the fields the caller is actually trying to change.
    const update = {};
    for (const f of fields)
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    const wantsOwnershipChange = typeof patch.ownership !== "undefined";

    const isTerminal = TERMINAL_STATUSES.includes(goat.status);

    // #4 STATE MACHINE — a terminal goat is locked: it cannot be revived or
    // re-transitioned, and only annotation fields (notes) may be edited.
    if (isTerminal) {
      const attempted = [
        ...Object.keys(update),
        ...(wantsOwnershipChange ? ["ownership"] : []),
      ];
      const illegal = attempted.filter(
        (f) => !TERMINAL_EDITABLE_FIELDS.includes(f),
      );
      if (illegal.length) {
        throw new AppError(
          `Goat is ${goat.status} (terminal); only ${TERMINAL_EDITABLE_FIELDS.join(", ")} can be edited`,
          409,
        );
      }
    }

    // Validate any requested status transition against the state machine.
    if (typeof update.status !== "undefined" && update.status !== goat.status) {
      const allowed = ALLOWED_TRANSITIONS[goat.status] || [];
      if (!allowed.includes(update.status)) {
        throw new AppError(
          `Cannot change status from ${goat.status} to ${update.status}`,
          409,
        );
      }
    }

    // #10 LINEAGE — validate sire/dam whenever either is being (re)assigned.
    if (
      typeof update.sireId !== "undefined" ||
      typeof update.damId !== "undefined"
    ) {
      await this.validateLineage(
        {
          sireId:
            typeof update.sireId !== "undefined" ? update.sireId : goat.sireId,
          damId:
            typeof update.damId !== "undefined" ? update.damId : goat.damId,
        },
        id,
      );
    }

    if (wantsOwnershipChange) {
      update.ownership = await this.resolveOwnership(patch.ownership);
    }
    return await goatRepository.updateById(id, update);
  }

  async addWeight(id, { weightKg, note }, actor) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    // Cannot record new field data against a terminal (sold/deceased/etc) goat.
    if (TERMINAL_STATUSES.includes(goat.status)) {
      throw new AppError(`Cannot add weight to a ${goat.status} goat`, 409);
    }
    // #5 WORKER SCOPING — this route is reachable by a WORKER via
    // COMPLETE_TASKS. We keep the field-worker path open but always attribute
    // the entry to the actor (recordedBy) so every weight is auditable.
    // LIMITATION: we do not yet verify the worker holds an *assigned* weigh
    // task for this specific goat (task assignment lives in the tasks module,
    // outside this change's scope). The value is validated and attributed,
    // which is the simplest safe guard; tightening to assigned-task-only is a
    // follow-up once the tasks linkage is exposed here.
    const updated = await goatRepository.addWeight(id, {
      weightKg,
      note: note || "",
      recordedBy: actor.id,
    });
    return updated;
  }

  // #1 WEIGHT CRUD — weight entries were append-only; managers can now correct
  // or remove an entry. Gated by MANAGE_GOATS at the route layer.
  async updateWeight(id, weightId, { weightKg, note }, actor) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    const exists = goat.weightHistory?.some(
      (w) => String(w._id) === String(weightId),
    );
    if (!exists) throw new AppError("Weight entry not found", 404);

    const patch = { recordedBy: actor.id };
    if (typeof weightKg !== "undefined") patch.weightKg = weightKg;
    if (typeof note !== "undefined") patch.note = note;

    return await goatRepository.updateWeight(id, weightId, patch);
  }

  async removeWeight(id, weightId) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);
    const exists = goat.weightHistory?.some(
      (w) => String(w._id) === String(weightId),
    );
    if (!exists) throw new AppError("Weight entry not found", 404);
    return await goatRepository.removeWeight(id, weightId);
  }

  async remove(id) {
    const goat = await goatRepository.findById(id);
    if (!goat) throw new AppError("Goat not found", 404);

    // #9 DELETE GUARD — block soft-delete while the goat still has open
    // (scheduled/overdue) health records or is referenced as another goat's
    // parent. This prevents orphaning schedules and breaking lineage links.
    const openHealth = await healthRepository.countOpenForGoat(goat._id);
    if (openHealth > 0) {
      throw new AppError(
        "Cannot delete: goat has scheduled or overdue health records",
        409,
      );
    }
    const childCount = await goatRepository.countChildren(goat._id);
    if (childCount > 0) {
      throw new AppError(
        "Cannot delete: goat is referenced as a parent (sire/dam) of other goats",
        409,
      );
    }

    await goatRepository.softDelete(id);
    return { message: "Goat removed" };
  }

  /** Returns a PNG data URL encoding a deep link to the goat passport. */
  async qrImage(id, actor) {
    const goat = await this.getById(id, actor);
    const payload = `rashtrafarm://goat/${goat.qrToken}`;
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
