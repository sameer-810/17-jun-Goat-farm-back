export function toItemDto(item) {
  const low = item.minStock > 0 && item.currentStock <= item.minStock;
  return {
    id: String(item._id),
    name: item.name,
    category: item.category,
    unit: item.unit,
    currentStock: item.currentStock,
    minStock: item.minStock,
    costPerUnit: item.costPerUnit,
    stockValue: Math.round((item.currentStock || 0) * (item.costPerUnit || 0)),
    supplier: item.supplier,
    notes: item.notes,
    isLow: low,
    createdAt: item.createdAt,
  };
}

export function toItemListDto(items) {
  return items.map(toItemDto);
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

export function toMovementDto(m) {
  const goat = m.relatedGoat;
  return {
    id: String(m._id),
    itemId: String(m.itemId),
    type: m.type,
    quantity: m.quantity,
    balanceAfter: m.balanceAfter,
    reason: m.reason,
    relatedGoat:
      goat && typeof goat === "object" && goat._id
        ? { id: String(goat._id), goatId: goat.goatId, name: goat.name }
        : null,
    performedBy: userMini(m.performedBy),
    reversalOf: m.reversalOf ? String(m.reversalOf) : null,
    createdAt: m.createdAt,
  };
}

export function toMovementListDto(items) {
  return items.map(toMovementDto);
}
