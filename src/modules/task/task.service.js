import { taskRepository } from "./task.repository.js";
import { userRepository } from "../user/user.repository.js";
import { notificationService } from "../notification/notification.service.js";
import { AppError } from "../../utils/AppError.js";
import { ROLES } from "../../config/roles.js";

class TaskService {
  async assign(payload, assignedBy) {
    const worker = await userRepository.findById(payload.assignedTo);
    if (!worker || !["worker", "manager", "vet"].includes(worker.role)) {
      throw new AppError("Assignee must be a worker, vet or manager", 400);
    }
    return await taskRepository.create({
      title: payload.title,
      type: payload.type || "other",
      description: payload.description || "",
      goatId: payload.goatId || null,
      assignedTo: payload.assignedTo,
      assignedBy,
      dueDate: payload.dueDate,
      priority: payload.priority || "normal",
    });
  }

  /** Workers can only ever act on / see their own tasks. */
  scopeFor(actor, params) {
    if (actor.role === ROLES.WORKER) {
      return { ...params, assignedTo: actor.id };
    }
    return params;
  }

  async list(actor, params) {
    return await taskRepository.list(this.scopeFor(actor, params));
  }

  async getById(id, actor) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    if (
      actor.role === ROLES.WORKER &&
      String(task.assignedTo?._id || task.assignedTo) !== String(actor.id)
    ) {
      throw new AppError("Task not found", 404);
    }
    return task;
  }

  assertOwnTask(task, actor) {
    if (String(task.assignedTo?._id || task.assignedTo) !== String(actor.id)) {
      throw new AppError("This task is not assigned to you", 403);
    }
  }

  async start(id, actor) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    this.assertOwnTask(task, actor);
    if (!["pending", "in_progress"].includes(task.status)) {
      throw new AppError(`Cannot start a ${task.status} task`, 400);
    }
    return await taskRepository.updateById(id, {
      status: "in_progress",
      startedAt: task.startedAt || new Date(),
    });
  }

  async complete(id, { proof, workerNote }, actor) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    this.assertOwnTask(task, actor);
    if (["approved"].includes(task.status)) {
      throw new AppError("Task already approved", 400);
    }
    const proofItems = (proof || []).map((p) => ({
      url: p.url,
      type: p.type || "image",
    }));
    return await taskRepository.updateById(id, {
      status: "submitted",
      proof: proofItems,
      workerNote: workerNote || "",
      completedAt: new Date(),
      rejectionReason: "",
    });
  }

  async approve(id, { publishToClient }, actor) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    if (task.status !== "submitted") {
      throw new AppError("Only submitted tasks can be approved", 400);
    }
    // Only publish to portal when the task targets a client-owned goat.
    const isClientGoat = task.goatId?.ownership?.type === "client";
    const willPublish = Boolean(publishToClient) && isClientGoat;
    const updated = await taskRepository.updateById(id, {
      status: "approved",
      approvedBy: actor.id,
      approvedAt: new Date(),
      publishedToClient: willPublish,
    });
    if (willPublish && task.goatId?.ownership?.clientUserId) {
      notificationService.send({
        userId: task.goatId.ownership.clientUserId,
        type: "goat_update",
        title: `New update for ${task.goatId.name || task.goatId.goatId}`,
        message: `${task.title} — a new photo update is available in your portal.`,
        channels: ["in_app", "whatsapp"],
        data: { goatId: String(task.goatId._id) },
      });
    }
    return updated;
  }

  async reject(id, { reason }, actor) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    if (task.status !== "submitted") {
      throw new AppError("Only submitted tasks can be rejected", 400);
    }
    return await taskRepository.updateById(id, {
      status: "rejected",
      approvedBy: actor.id,
      approvedAt: new Date(),
      rejectionReason: reason || "Needs rework",
    });
  }

  async update(id, patch) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    const update = {};
    for (const f of [
      "title",
      "type",
      "description",
      "goatId",
      "assignedTo",
      "dueDate",
      "priority",
    ]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    return await taskRepository.updateById(id, update);
  }

  async remove(id) {
    const task = await taskRepository.findById(id);
    if (!task) throw new AppError("Task not found", 404);
    await taskRepository.softDelete(id);
    return { message: "Task removed" };
  }

  async stats(actor) {
    const scope = actor.role === ROLES.WORKER ? { assignedTo: actor.id } : {};
    return await taskRepository.stats(scope);
  }
}

export const taskService = new TaskService();
