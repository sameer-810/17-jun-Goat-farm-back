function userMini(u) {
  if (!u) return null;
  if (typeof u !== "object" || !u._id) return { id: String(u) };
  return {
    id: String(u._id),
    name: `${u.firstName} ${u.lastName}`.trim(),
    email: u.email,
    role: u.role,
  };
}

function goatMini(g) {
  if (!g) return null;
  if (typeof g !== "object" || !g._id) return { id: String(g) };
  return {
    id: String(g._id),
    goatId: g.goatId,
    name: g.name,
    photo: g.photo,
    ownershipType: g.ownership?.type || "farm",
  };
}

export function toTaskDto(task) {
  return {
    id: String(task._id),
    title: task.title,
    type: task.type,
    description: task.description,
    goat: goatMini(task.goatId),
    assignedTo: userMini(task.assignedTo),
    assignedBy: userMini(task.assignedBy),
    dueDate: task.dueDate,
    priority: task.priority,
    status: task.status,
    proof: (task.proof || []).map((p) => ({
      id: String(p._id),
      url: p.url,
      type: p.type,
    })),
    workerNote: task.workerNote,
    startedAt: task.startedAt,
    completedAt: task.completedAt,
    approvedBy: userMini(task.approvedBy),
    approvedAt: task.approvedAt,
    rejectionReason: task.rejectionReason,
    publishedToClient: task.publishedToClient,
    createdAt: task.createdAt,
  };
}

export function toTaskListDto(tasks) {
  return tasks.map(toTaskDto);
}
