export function toStaffDto(staff) {
  const u = staff.userId;
  return {
    id: String(staff._id),
    name: staff.name,
    designation: staff.designation,
    phone: staff.phone,
    photo: staff.photo,
    user:
      u && typeof u === "object" && u._id
        ? { id: String(u._id), email: u.email, role: u.role }
        : null,
    joinDate: staff.joinDate,
    salaryAmount: staff.salaryAmount,
    salaryCycle: staff.salaryCycle,
    status: staff.status,
    notes: staff.notes,
    createdAt: staff.createdAt,
  };
}

export function toStaffListDto(items) {
  return items.map(toStaffDto);
}

export function toAttendanceDto(a) {
  return {
    id: String(a._id),
    staffId: String(a.staffId),
    date: a.date,
    status: a.status,
    note: a.note,
  };
}

export function toSalaryDto(s) {
  return {
    id: String(s._id),
    staffId: String(s.staffId),
    month: s.month,
    amount: s.amount,
    status: s.status,
    paidDate: s.paidDate,
    note: s.note,
  };
}

export function toStaffProfileDto({ staff, attendance, salary }) {
  return {
    staff: toStaffDto(staff),
    attendance: attendance.map(toAttendanceDto),
    salary: salary.map(toSalaryDto),
  };
}
