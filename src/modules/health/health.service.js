import { healthRepository } from "./health.repository.js";
import { goatRepository } from "../goat/goat.repository.js";
import { goatService } from "../goat/goat.service.js";
import { notificationService } from "../notification/notification.service.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";
import { SCHEDULABLE_TYPES, HealthRecordModel } from "./health.model.js";

class HealthService {
  /** Goat-id filter for clients (own goats only); null for staff (all). */
  async clientScope(actor) {
    if (actor.role === ROLES.CLIENT) {
      return await goatRepository.idsForClient(actor.id);
    }
    return null;
  }

  /**
   * #6 SCOPING — explicit, robust ownership assertion for a single record.
   * A CLIENT may only access a record whose goat they own. We resolve the
   * goat fresh (not relying solely on a populated snapshot) and delegate to
   * the goat service, which throws 404 when the client does not own the goat.
   * No-op for staff roles.
   */
  async assertCanAccessRecord(record, actor) {
    if (actor.role !== ROLES.CLIENT) return;
    const goatId = record.goatId?._id || record.goatId;
    if (!goatId) throw new AppError("Record not found", 404);
    // Throws 404 if the client does not own this goat.
    await goatService.getById(goatId, actor);
  }

  async createRecord(payload, actor) {
    const goat = await goatRepository.findById(payload.goatId);
    if (!goat) throw new AppError("Goat not found", 404);

    // #14 — a health record (or applied health status) only makes sense for a
    // living, on-farm goat. Reject for sold/deceased/transferred goats.
    if (goat.status !== "active") {
      throw new AppError(
        `Cannot create a health record for a ${goat.status} goat`,
        409,
      );
    }

    const isSchedulable = SCHEDULABLE_TYPES.includes(payload.type);
    const scheduled = isSchedulable && payload.dueDate && !payload.performedAt;

    const data = {
      goatId: payload.goatId,
      type: payload.type,
      title: payload.title,
      description: payload.description || "",
      medicine: payload.medicine || "",
      dosage: payload.dosage || "",
      vetNotes: payload.vetNotes || "",
      appliedHealthStatus: payload.appliedHealthStatus || null,
      recordedBy: actor.id,
      attachments: payload.attachments || [],
    };

    if (scheduled) {
      data.status = "scheduled";
      data.dueDate = payload.dueDate;
    } else {
      data.status = "completed";
      data.performedAt = payload.performedAt || new Date();
      if (payload.dueDate) data.dueDate = payload.dueDate; // e.g. next-due reminder
    }

    const record = await healthRepository.create(data);

    // Apply health status to the goat for completed clinical events.
    if (!scheduled && payload.appliedHealthStatus) {
      await goatRepository.setHealthStatus(
        payload.goatId,
        payload.appliedHealthStatus,
      );
    }

    return await healthRepository.findById(record._id);
  }

  async completeScheduled(id, payload, actor) {
    const record = await healthRepository.findById(id);
    if (!record) throw new AppError("Record not found", 404);
    if (!["scheduled", "overdue"].includes(record.status)) {
      throw new AppError("Only scheduled items can be completed", 400);
    }
    const patch = {
      status: "completed",
      completedAt: new Date(),
      performedAt: new Date(),
      recordedBy: actor.id,
    };
    if (payload.medicine) patch.medicine = payload.medicine;
    if (payload.dosage) patch.dosage = payload.dosage;
    if (payload.vetNotes) patch.vetNotes = payload.vetNotes;
    if (payload.nextDueDate) {
      // chain the next dose as a fresh scheduled item
      await healthRepository.create({
        goatId: record.goatId._id || record.goatId,
        type: record.type,
        title: record.title,
        status: "scheduled",
        dueDate: payload.nextDueDate,
        recordedBy: actor.id,
      });
    }
    return await healthRepository.updateById(id, patch);
  }

  /**
   * #2 — Cancel a scheduled/overdue item. The `cancelled` status was
   * previously unreachable. Only open (scheduled/overdue) items can be
   * cancelled; completed/already-cancelled items are rejected.
   */
  async cancel(id, payload, actor) {
    const record = await healthRepository.findById(id);
    if (!record) throw new AppError("Record not found", 404);
    if (!["scheduled", "overdue"].includes(record.status)) {
      throw new AppError(
        `Only scheduled or overdue items can be cancelled (current: ${record.status})`,
        409,
      );
    }
    const patch = { status: "cancelled", recordedBy: actor.id };
    if (payload?.vetNotes) patch.vetNotes = payload.vetNotes;
    return await healthRepository.updateById(id, patch);
  }

  /**
   * #2 — Reopen a completed record back to "scheduled" so it can be redone.
   * Requires a dueDate (existing or supplied) so the reopened item lands on
   * the schedule/reminder pipeline. Only completed records can be reopened.
   */
  async reopen(id, payload, actor) {
    const record = await healthRepository.findById(id);
    if (!record) throw new AppError("Record not found", 404);
    if (record.status !== "completed") {
      throw new AppError(
        `Only completed records can be reopened (current: ${record.status})`,
        409,
      );
    }
    const dueDate = payload?.dueDate || record.dueDate;
    if (!dueDate) {
      throw new AppError("A dueDate is required to reopen this record", 400);
    }
    const patch = {
      status: "scheduled",
      dueDate,
      completedAt: null,
      performedAt: null,
      reminderSent: false,
      recordedBy: actor.id,
    };
    return await healthRepository.updateById(id, patch);
  }

  async timelineForGoat(goatId, actor) {
    // Ensures clients can only read their own goats' timeline.
    await goatService.getById(goatId, actor);
    return await healthRepository.timeline(goatId);
  }

  async list(params, actor) {
    const goatIds = await this.clientScope(actor);
    if (goatIds) params = { ...params, goatIds };
    return await healthRepository.list(params);
  }

  async schedule(params, actor) {
    const goatIds = await this.clientScope(actor);
    return await healthRepository.schedule({
      ...params,
      goatIds: goatIds || params.goatIds,
    });
  }

  async getById(id, actor) {
    const record = await healthRepository.findById(id);
    if (!record) throw new AppError("Record not found", 404);
    await this.assertCanAccessRecord(record, actor);
    return record;
  }

  async update(id, patch) {
    const record = await healthRepository.findById(id);
    if (!record) throw new AppError("Record not found", 404);
    const update = {};
    for (const f of [
      "title",
      "description",
      "medicine",
      "dosage",
      "vetNotes",
      "dueDate",
    ]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    if (patch.appliedHealthStatus) {
      // #14 — only apply a health status to a still-active goat.
      const goatId = record.goatId?._id || record.goatId;
      const goat = await goatRepository.findById(goatId);
      if (!goat) throw new AppError("Goat not found", 404);
      if (goat.status !== "active") {
        throw new AppError(
          `Cannot apply health status to a ${goat.status} goat`,
          409,
        );
      }
      update.appliedHealthStatus = patch.appliedHealthStatus;
      await goatRepository.setHealthStatus(goatId, patch.appliedHealthStatus);
    }
    return await healthRepository.updateById(id, update);
  }

  async remove(id) {
    const record = await healthRepository.findById(id);
    if (!record) throw new AppError("Record not found", 404);
    await healthRepository.softDelete(id);
    return { message: "Record removed" };
  }

  /** Dashboard alerts: sick goats + overdue + due-soon schedules. */
  async alerts(actor) {
    await healthRepository.markOverdue();
    const goatIds = await this.clientScope(actor);

    const sick = await goatRepository.findSick(goatIds);

    const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const upcoming = await healthRepository.schedule({
      goatIds: goatIds || undefined,
      to: soon,
    });
    const overdue = upcoming.filter((r) => r.status === "overdue");
    const dueSoon = upcoming.filter((r) => r.status === "scheduled");

    return {
      sickCount: sick.length,
      overdueCount: overdue.length,
      dueSoonCount: dueSoon.length,
      sick,
      overdue,
      dueSoon,
    };
  }

  async stats(actor) {
    const goatIds = await this.clientScope(actor);
    const base = { isDeleted: false };
    if (goatIds) base.goatId = { $in: goatIds };
    const [vaccinations, dewormings, treatments, scheduled, overdue] =
      await Promise.all([
        HealthRecordModel.countDocuments({
          ...base,
          type: "vaccination",
          status: "completed",
        }),
        HealthRecordModel.countDocuments({
          ...base,
          type: "deworming",
          status: "completed",
        }),
        HealthRecordModel.countDocuments({
          ...base,
          type: { $in: ["treatment", "diagnosis"] },
        }),
        HealthRecordModel.countDocuments({ ...base, status: "scheduled" }),
        HealthRecordModel.countDocuments({ ...base, status: "overdue" }),
      ]);
    return { vaccinations, dewormings, treatments, scheduled, overdue };
  }

  /**
   * Reminder pass: mark overdue, then collect items due within the window and
   * flag them as reminded. Returns the items "notified" (WhatsApp/email hook
   * lands in Phase 8 — here we mark + return them).
   */
  async runReminders(windowHours = 24) {
    const flipped = await healthRepository.markOverdue();
    const windowEnd = new Date(Date.now() + windowHours * 60 * 60 * 1000);
    const due = await healthRepository.dueForReminder(windowEnd);
    for (const r of due) {
      await healthRepository.updateById(r._id, { reminderSent: true });
      // Notify the owning client for a client goat; otherwise alert admins.
      const goat = r.goatId;
      const clientUserId =
        goat?.ownership?.type === "client" ? goat.ownership.clientUserId : null;
      const payload = {
        type: "health_reminder",
        title: `${r.type === "vaccination" ? "Vaccination" : "Deworming"} due — ${goat?.goatId || ""}`,
        message: `${r.title} for ${goat?.name || goat?.goatId || "a goat"} is due ${new Date(r.dueDate).toDateString()}.`,
        channels: ["in_app", "whatsapp"],
        data: { recordId: String(r._id) },
      };
      if (clientUserId) {
        notificationService.send({ ...payload, userId: clientUserId });
      } else {
        notificationService.notifyAdmins(payload);
      }
    }
    return {
      flippedToOverdue: flipped,
      reminded: due.length,
      items: due.map((r) => ({
        id: String(r._id),
        goat: r.goatId?.goatId,
        type: r.type,
        title: r.title,
        dueDate: r.dueDate,
      })),
    };
  }
}

export const healthService = new HealthService();
