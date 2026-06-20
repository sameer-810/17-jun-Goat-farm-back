import { staffRepository } from "./staff.repository.js";
import { financeService } from "../finance/finance.service.js";
import { AppError } from "../../utils/AppError.js";

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}
function monthKey() {
  return new Date().toISOString().slice(0, 7);
}

class StaffService {
  async create(payload) {
    return await staffRepository.create({
      name: payload.name,
      designation: payload.designation || "worker",
      phone: payload.phone || "",
      photo: payload.photo || "",
      userId: payload.userId || null,
      joinDate: payload.joinDate || new Date(),
      salaryAmount: payload.salaryAmount || 0,
      salaryCycle: payload.salaryCycle || "monthly",
      notes: payload.notes || "",
    });
  }

  async getById(id) {
    const staff = await staffRepository.findById(id);
    if (!staff) throw new AppError("Staff not found", 404);
    return staff;
  }

  async getProfile(id) {
    const staff = await this.getById(id);
    const [attendance, salary] = await Promise.all([
      staffRepository.attendanceFor(id, {}),
      staffRepository.salaryFor(id),
    ]);
    return { staff, attendance, salary };
  }

  async list(params) {
    return await staffRepository.list(params);
  }

  async update(id, patch) {
    const staff = await staffRepository.findById(id);
    if (!staff) throw new AppError("Staff not found", 404);
    const update = {};
    for (const f of [
      "name",
      "designation",
      "phone",
      "photo",
      "salaryAmount",
      "salaryCycle",
      "status",
      "notes",
      "userId",
    ]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    return await staffRepository.update(id, update);
  }

  async remove(id) {
    const staff = await staffRepository.findById(id);
    if (!staff) throw new AppError("Staff not found", 404);
    await staffRepository.softDelete(id);
    return { message: "Staff removed" };
  }

  async markAttendance(id, payload, actorId) {
    await this.getById(id);
    const date = payload.date || todayKey();
    return await staffRepository.upsertAttendance(id, date, {
      status: payload.status,
      note: payload.note || "",
      markedBy: actorId,
    });
  }

  async attendance(id, params) {
    await this.getById(id);
    return await staffRepository.attendanceFor(id, params);
  }

  async attendanceToday() {
    return await staffRepository.attendanceOnDate(todayKey());
  }

  async recordSalary(id, payload, actorId) {
    const staff = await this.getById(id);
    const month = payload.month || monthKey();
    const amount = payload.amount ?? staff.salaryAmount;
    const status = payload.status || "paid";
    const record = await staffRepository.upsertSalary(id, month, {
      amount,
      status,
      paidDate: payload.paidDate || new Date(),
      note: payload.note || "",
      recordedBy: actorId,
    });
    // Paid salary flows into Finance as an expense. Claim the posting slot
    // atomically (financePosted false→true) so concurrent requests for the same
    // month can't double-post; only the winner posts to finance.
    if (status === "paid" && !record.financePosted) {
      const tx = await financeService.record({
        type: "expense",
        category: "salary",
        amount,
        description: `Salary ${month} — ${staff.name}`,
        relatedStaff: staff._id,
        source: "salary",
        recordedBy: actorId,
      });
      const claimed = await staffRepository.claimSalaryPosted(
        record._id,
        tx._id,
      );
      if (claimed) return claimed;
      // Lost the race: another request already posted. Reverse our duplicate
      // finance entry so the ledger stays consistent.
      await financeService.reverse(tx._id, {
        actorId,
        reason: `Salary ${month} duplicate post reversal`,
      });
      return await staffRepository.salaryRecord(id, month);
    }
    return record;
  }

  async voidSalary(id, month, actorId) {
    await this.getById(id);
    const record = await staffRepository.salaryRecord(id, month);
    if (!record) throw new AppError("Salary record not found", 404);
    if (record.financePosted && record.financeTxId) {
      await financeService.reverse(record.financeTxId, {
        actorId,
        reason: `Salary void ${month}`,
      });
    }
    return await staffRepository.resetSalaryPosting(record._id);
  }

  async salary(id) {
    await this.getById(id);
    return await staffRepository.salaryFor(id);
  }

  async stats() {
    const today = todayKey();
    const month = monthKey();
    const [active, presentToday, salaryPaid] = await Promise.all([
      staffRepository.countActive(),
      staffRepository.countPresentOn(today),
      staffRepository.salaryPaidThisMonth(month),
    ]);
    return {
      activeStaff: active,
      presentToday,
      absentToday: Math.max(0, active - presentToday),
      salaryPaidThisMonth: salaryPaid.total,
    };
  }
}

export const staffService = new StaffService();
