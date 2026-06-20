import { HealthRecordModel } from "./health.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

const GOAT_FIELDS = "goatId name photo ownership healthStatus";
const USER_FIELDS = "firstName lastName role";

class HealthRepository {
  async create(data) {
    return await HealthRecordModel.create(data);
  }

  async findById(id) {
    return await HealthRecordModel.findOne({ _id: id, isDeleted: false })
      .populate("goatId", GOAT_FIELDS)
      .populate("recordedBy", USER_FIELDS);
  }

  async list({ page, limit, goatId, goatIds, type, status, from, to }) {
    const query = { isDeleted: false };
    if (goatId) query.goatId = goatId;
    if (goatIds) query.goatId = { $in: goatIds };
    if (type) query.type = type;
    if (status) query.status = status;
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }
    return await runPagedQuery({
      model: HealthRecordModel,
      query,
      page,
      limit,
      sortBy: "createdAt",
      sortDir: "desc",
      populate: [
        { path: "goatId", select: GOAT_FIELDS },
        { path: "recordedBy", select: USER_FIELDS },
      ],
    });
  }

  async timeline(goatId) {
    return await HealthRecordModel.find({ goatId, isDeleted: false })
      .populate("recordedBy", USER_FIELDS)
      .sort({ createdAt: -1 })
      .lean();
  }

  async schedule({ goatIds, from, to, includeOverdue = true }) {
    const statuses = includeOverdue ? ["scheduled", "overdue"] : ["scheduled"];
    const query = {
      isDeleted: false,
      status: { $in: statuses },
      dueDate: { $ne: null },
    };
    if (goatIds) query.goatId = { $in: goatIds };
    if (from || to) {
      query.dueDate = { ...(query.dueDate || {}) };
      if (from) query.dueDate.$gte = new Date(from);
      if (to) query.dueDate.$lte = new Date(to);
    }
    return await HealthRecordModel.find(query)
      .populate("goatId", GOAT_FIELDS)
      .sort({ dueDate: 1 })
      .lean();
  }

  async updateById(id, patch) {
    return await HealthRecordModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      patch,
      {
        new: true,
      },
    )
      .populate("goatId", GOAT_FIELDS)
      .populate("recordedBy", USER_FIELDS);
  }

  async softDelete(id) {
    return await HealthRecordModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date() },
      { new: true },
    );
  }

  /** Count open (scheduled/overdue) health records for a goat. */
  async countOpenForGoat(goatId) {
    return await HealthRecordModel.countDocuments({
      goatId,
      isDeleted: false,
      status: { $in: ["scheduled", "overdue"] },
    });
  }

  /** Scheduled items now past due — flip to overdue. Returns count. */
  async markOverdue() {
    const res = await HealthRecordModel.updateMany(
      { isDeleted: false, status: "scheduled", dueDate: { $lt: new Date() } },
      { $set: { status: "overdue" } },
    );
    return res.modifiedCount || 0;
  }

  /** Scheduled/overdue items due within the window with no reminder yet. */
  async dueForReminder(windowEnd) {
    return await HealthRecordModel.find({
      isDeleted: false,
      status: { $in: ["scheduled", "overdue"] },
      reminderSent: false,
      dueDate: { $lte: windowEnd },
    }).populate("goatId", GOAT_FIELDS);
  }
}

export const healthRepository = new HealthRepository();
