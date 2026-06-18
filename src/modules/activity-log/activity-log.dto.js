export function toActivityLogDto(log) {
  const actor =
    log.userId && typeof log.userId === "object" ? log.userId : null;
  return {
    id: String(log._id),
    user: actor
      ? {
          id: String(actor._id),
          name: `${actor.firstName} ${actor.lastName}`.trim(),
          email: actor.email,
          role: actor.role,
        }
      : null,
    userRole: log.userRole,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId ? String(log.entityId) : null,
    description: log.description,
    metadata: log.metadata,
    ipAddress: log.ipAddress,
    createdAt: log.createdAt,
  };
}

export function toActivityLogListDto(logs) {
  return logs.map(toActivityLogDto);
}
