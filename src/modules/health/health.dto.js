function goatMini(g) {
  if (!g) return null;
  if (typeof g !== "object" || !g._id) return { id: String(g) };
  return {
    id: String(g._id),
    goatId: g.goatId,
    name: g.name,
    photo: g.photo,
    healthStatus: g.healthStatus,
    ownershipType: g.ownership?.type || "farm",
  };
}

function userMini(u) {
  if (!u) return null;
  if (typeof u !== "object" || !u._id) return { id: String(u) };
  return {
    id: String(u._id),
    name: `${u.firstName} ${u.lastName}`.trim(),
    role: u.role,
  };
}

export function toHealthDto(r) {
  return {
    id: String(r._id),
    goat: goatMini(r.goatId),
    type: r.type,
    title: r.title,
    description: r.description,
    medicine: r.medicine,
    dosage: r.dosage,
    vetNotes: r.vetNotes,
    appliedHealthStatus: r.appliedHealthStatus,
    recordedBy: userMini(r.recordedBy),
    status: r.status,
    performedAt: r.performedAt,
    dueDate: r.dueDate,
    completedAt: r.completedAt,
    reminderSent: r.reminderSent,
    attachments: (r.attachments || []).map((a) => ({
      id: String(a._id),
      url: a.url,
      type: a.type,
    })),
    createdAt: r.createdAt,
  };
}

export function toHealthListDto(items) {
  return items.map(toHealthDto);
}

export function toGoatHealthMini(g) {
  return goatMini(g);
}
