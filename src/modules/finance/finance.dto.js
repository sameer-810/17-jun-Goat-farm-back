function userMini(u) {
  if (!u) return null;
  if (typeof u !== "object" || !u._id) return { id: String(u) };
  return {
    id: String(u._id),
    name: `${u.firstName} ${u.lastName}`.trim(),
    role: u.role,
  };
}

export function toTransactionDto(t) {
  const g = t.relatedGoat;
  return {
    id: String(t._id),
    type: t.type,
    category: t.category,
    amount: t.amount,
    date: t.date,
    description: t.description,
    paymentMethod: t.paymentMethod,
    relatedGoat:
      g && typeof g === "object" && g._id
        ? { id: String(g._id), goatId: g.goatId, name: g.name }
        : g
          ? { id: String(g) }
          : null,
    source: t.source,
    recordedBy: userMini(t.recordedBy),
    createdAt: t.createdAt,
  };
}

export function toTransactionListDto(items) {
  return items.map(toTransactionDto);
}
