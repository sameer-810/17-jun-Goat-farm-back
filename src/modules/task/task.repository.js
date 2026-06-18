import { TaskModel } from "./task.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

const GOAT_FIELDS = "goatId name photo ownership";
const USER_FIELDS = "firstName lastName email role";

class TaskRepository {
  async create(data) {
    return await TaskModel.create(data);
  }

  async findById(id) {
    return await TaskModel.findOne({ _id: id, isDeleted: false })
      .populate("goatId", GOAT_FIELDS)
      .populate("assignedTo", USER_FIELDS)
      .populate("assignedBy", USER_FIELDS)
      .populate("approvedBy", USER_FIELDS);
  }

  async list({ page, limit, status, assignedTo, type, goatId, from, to }) {
    const query = { isDeleted: false };
    if (status) query.status = status;
    if (assignedTo) query.assignedTo = assignedTo;
    if (type) query.type = type;
    if (goatId) query.goatId = goatId;
    if (from || to) {
      query.dueDate = {};
      if (from) query.dueDate.$gte = new Date(from);
      if (to) query.dueDate.$lte = new Date(to);
    }
    return await runPagedQuery({
      model: TaskModel,
      query,
      page,
      limit,
      sortBy: "dueDate",
      sortDir: "asc",
      populate: [
        { path: "goatId", select: GOAT_FIELDS },
        { path: "assignedTo", select: USER_FIELDS },
      ],
    });
  }

  async updateById(id, patch) {
    return await TaskModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      patch,
      {
        new: true,
      },
    )
      .populate("goatId", GOAT_FIELDS)
      .populate("assignedTo", USER_FIELDS)
      .populate("assignedBy", USER_FIELDS)
      .populate("approvedBy", USER_FIELDS);
  }

  async softDelete(id) {
    return await TaskModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date() },
      { new: true },
    );
  }

  async stats(scope = {}) {
    const base = { isDeleted: false, ...scope };
    const now = new Date();
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const [pendingToday, awaitingApproval, approvedToday, overdue, total] =
      await Promise.all([
        TaskModel.countDocuments({
          ...base,
          status: { $in: ["pending", "in_progress"] },
          dueDate: { $gte: startOfDay, $lt: endOfDay },
        }),
        TaskModel.countDocuments({ ...base, status: "submitted" }),
        TaskModel.countDocuments({
          ...base,
          status: "approved",
          approvedAt: { $gte: startOfDay, $lt: endOfDay },
        }),
        TaskModel.countDocuments({
          ...base,
          status: { $in: ["pending", "in_progress"] },
          dueDate: { $lt: startOfDay },
        }),
        TaskModel.countDocuments(base),
      ]);

    return { pendingToday, awaitingApproval, approvedToday, overdue, total };
  }
}

export const taskRepository = new TaskRepository();
