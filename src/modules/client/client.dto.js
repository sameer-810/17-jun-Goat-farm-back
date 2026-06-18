function userMini(u) {
  if (!u) return null;
  if (typeof u !== "object" || !u._id) return { id: String(u) };
  return {
    id: String(u._id),
    name: `${u.firstName} ${u.lastName}`.trim(),
    email: u.email,
    phone: u.phone,
    isActive: u.isActive,
  };
}

export function toClientDto(p) {
  return {
    id: String(p._id),
    user: userMini(p.userId),
    userId: String(p.userId?._id || p.userId),
    kycType: p.kycType,
    kycNumber: p.kycNumber,
    kycDocs: (p.kycDocs || []).map((d) => ({
      id: String(d._id),
      url: d.url,
      label: d.label,
    })),
    agreementUrl: p.agreementUrl,
    agreementSignedAt: p.agreementSignedAt,
    address: p.address || {},
    notes: p.notes,
    status: p.status,
    createdAt: p.createdAt,
  };
}

export function toClientListDto(items) {
  return items.map((e) => ({
    ...toClientDto(e.profile),
    goatCount: e.goatCount,
    subscriptionCount: e.subscriptionCount,
  }));
}
