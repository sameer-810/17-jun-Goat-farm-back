import {
  StaffModel,
  AttendanceModel,
  SalaryRecordModel,
} from "./staff.model.js";
import { runPagedQuery } from "../common/shared-crud/resourceRepositoryHelpers.js";

class StaffRepository {
  async create(data) {
    return await StaffModel.create(data);
  }

  async findById(id) {
    return await StaffModel.findOne({ _id: id, isDeleted: false }).populate(
      "userId",
      "firstName lastName email role",
    );
  }

  async list({ page, limit, status, search }) {
    const query = { isDeleted: false };
    if (status) query.status = status;
    if (search) query.name = { $regex: search, $options: "i" };
    return await runPagedQuery({
      model: StaffModel,
      query,
      page,
      limit,
      sortBy: "name",
      sortDir: "asc",
    });
  }

  async update(id, patch) {
    return await StaffModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      patch,
      { new: true },
    );
  }

  async softDelete(id) {
    return await StaffModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true, deletedAt: new Date(), status: "inactive" },
      { new: true },
    );
  }

  async countActive() {
    return await StaffModel.countDocuments({
      isDeleted: false,
      status: "active",
    });
  }

  async activeIds() {
    const docs = await StaffModel.find(
      { isDeleted: false, status: "active" },
      { _id: 1 },
    ).lean();
    return docs.map((d) => d._id);
  }

  // ---- Attendance ----
  async upsertAttendance(staffId, date, data) {
    return await AttendanceModel.findOneAndUpdate(
      { staffId, date },
      { $set: { ...data, staffId, date } },
      { new: true, upsert: true },
    );
  }

  async attendanceFor(staffId, { from, to }) {
    const query = { staffId };
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = from;
      if (to) query.date.$lte = to;
    }
    return await AttendanceModel.find(query)
      .sort({ date: -1 })
      .limit(60)
      .lean();
  }

  async attendanceOnDate(date) {
    return await AttendanceModel.find({ date }).lean();
  }

  async countPresentOn(date) {
    return await AttendanceModel.countDocuments({
      date,
      status: { $in: ["present", "half_day"] },
    });
  }

  // ---- Salary ----
  async upsertSalary(staffId, month, data) {
    return await SalaryRecordModel.findOneAndUpdate(
      { staffId, month },
      { $set: { ...data, staffId, month } },
      { new: true, upsert: true },
    );
  }

  async salaryFor(staffId) {
    return await SalaryRecordModel.find({ staffId })
      .sort({ month: -1 })
      .limit(24)
      .lean();
  }

  async salaryRecord(staffId, month) {
    return await SalaryRecordModel.findOne({ staffId, month });
  }

  /**
   * Atomically claim the finance-posting slot: flips financePosted false→true
   * and stores the tx id in one conditional update. Returns the updated doc only
   * when this caller won the race (matched financePosted:false), else null so
   * concurrent requests can't double-post.
   */
  async claimSalaryPosted(id, financeTxId) {
    return await SalaryRecordModel.findOneAndUpdate(
      { _id: id, financePosted: false },
      { $set: { financePosted: true, financeTxId } },
      { new: true },
    );
  }

  async resetSalaryPosting(id) {
    return await SalaryRecordModel.findByIdAndUpdate(
      id,
      { $set: { status: "pending", financePosted: false, financeTxId: null } },
      { new: true },
    );
  }

  async salaryPaidThisMonth(month) {
    const agg = await SalaryRecordModel.aggregate([
      { $match: { month, status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]);
    return { total: agg[0]?.total || 0, count: agg[0]?.count || 0 };
  }
}

export const staffRepository = new StaffRepository();
