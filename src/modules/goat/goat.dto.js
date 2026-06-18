function parentDto(p) {
  if (!p) return null;
  if (typeof p !== "object" || !p._id) return { id: String(p) };
  return {
    id: String(p._id),
    goatId: p.goatId,
    name: p.name,
    breed: p.breed,
    gender: p.gender,
    photo: p.photo,
  };
}

function ownershipDto(o) {
  if (!o) return { type: "farm", clientUserId: null, clientName: "" };
  const c = o.clientUserId;
  const clientUserId =
    c && typeof c === "object" ? String(c._id) : c ? String(c) : null;
  const clientName =
    o.clientName ||
    (c && typeof c === "object" ? `${c.firstName} ${c.lastName}`.trim() : "");
  return { type: o.type, clientUserId, clientName };
}

export function toGoatDto(goat) {
  const weights = (goat.weightHistory || []).map((w) => ({
    id: String(w._id),
    weightKg: w.weightKg,
    recordedAt: w.recordedAt,
    note: w.note || "",
  }));
  const latestWeight = weights.length
    ? weights[weights.length - 1].weightKg
    : null;

  return {
    id: String(goat._id),
    goatId: goat.goatId,
    qrToken: goat.qrToken,
    earTagNo: goat.earTagNo,
    name: goat.name,
    breed: goat.breed,
    color: goat.color,
    gender: goat.gender,
    dateOfBirth: goat.dateOfBirth,
    photo: goat.photo,
    purchasePrice: goat.purchasePrice,
    currentValue: goat.currentValue,
    weightHistory: weights,
    latestWeight,
    ownership: ownershipDto(goat.ownership),
    sire: parentDto(goat.sireId),
    dam: parentDto(goat.damId),
    status: goat.status,
    healthStatus: goat.healthStatus,
    notes: goat.notes,
    createdAt: goat.createdAt,
    updatedAt: goat.updatedAt,
  };
}

export function toGoatListItemDto(goat) {
  const weights = goat.weightHistory || [];
  const latestWeight = weights.length
    ? weights[weights.length - 1].weightKg
    : null;
  return {
    id: String(goat._id),
    goatId: goat.goatId,
    name: goat.name,
    breed: goat.breed,
    gender: goat.gender,
    photo: goat.photo,
    earTagNo: goat.earTagNo,
    status: goat.status,
    healthStatus: goat.healthStatus,
    latestWeight,
    ownership: ownershipDto(goat.ownership),
    createdAt: goat.createdAt,
  };
}

export function toGoatListDto(goats) {
  return goats.map(toGoatListItemDto);
}
