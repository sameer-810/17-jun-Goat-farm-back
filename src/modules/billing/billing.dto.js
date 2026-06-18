function clientMini(u) {
  if (!u) return null;
  if (typeof u !== "object" || !u._id) return { id: String(u) };
  return {
    id: String(u._id),
    name: `${u.firstName} ${u.lastName}`.trim(),
    email: u.email,
    phone: u.phone,
  };
}

export function toPackageDto(p) {
  return {
    id: String(p._id),
    name: p.name,
    monthlyAmount: p.monthlyAmount,
    description: p.description,
    isActive: p.isActive,
  };
}
export const toPackageListDto = (items) => items.map(toPackageDto);

export function toSubscriptionDto(s) {
  const g = s.goatId;
  return {
    id: String(s._id),
    goat:
      g && typeof g === "object" && g._id
        ? { id: String(g._id), goatId: g.goatId, name: g.name, photo: g.photo }
        : { id: String(g) },
    packageName: s.packageName,
    monthlyAmount: s.monthlyAmount,
    status: s.status,
    startDate: s.startDate,
  };
}
export const toSubscriptionListDto = (items) => items.map(toSubscriptionDto);

export function toInvoiceDto(inv) {
  return {
    id: String(inv._id),
    invoiceNo: inv.invoiceNo,
    client: clientMini(inv.clientUserId),
    clientUserId: String(inv.clientUserId?._id || inv.clientUserId),
    period: inv.period,
    lineItems: (inv.lineItems || []).map((li) => ({
      id: String(li._id),
      goatId: li.goatId ? String(li.goatId) : null,
      goatName: li.goatName,
      packageName: li.packageName,
      amount: li.amount,
    })),
    subtotal: inv.subtotal,
    total: inv.total,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueDate: inv.dueDate,
    paidAt: inv.paidAt,
    createdAt: inv.createdAt,
  };
}
export const toInvoiceListDto = (items) => items.map(toInvoiceDto);

export function toPaymentDto(p) {
  return {
    id: String(p._id),
    invoiceId: String(p.invoiceId),
    amount: p.amount,
    method: p.method,
    status: p.status,
    razorpayPaymentId: p.razorpayPaymentId,
    paidAt: p.paidAt,
  };
}
export const toPaymentListDto = (items) => items.map(toPaymentDto);
