function goatMini(g) {
  if (!g) return null;
  if (typeof g !== "object" || !g._id) return { id: String(g) };
  return { id: String(g._id), goatId: g.goatId, name: g.name, photo: g.photo };
}

export function toBuyerDto(b) {
  return {
    id: String(b._id),
    name: b.name,
    phone: b.phone,
    address: b.address,
    notes: b.notes,
  };
}
export const toBuyerListDto = (items) => items.map(toBuyerDto);

export function toSaleDto(s) {
  return {
    id: String(s._id),
    invoiceNo: s.invoiceNo,
    goat: goatMini(s.goatId),
    goatCode: s.goatCode,
    goatName: s.goatName,
    buyerName: s.buyerName,
    buyerPhone: s.buyerPhone,
    salePrice: s.salePrice,
    saleDate: s.saleDate,
    paymentStatus: s.paymentStatus,
    paymentMethod: s.paymentMethod,
    wasClientOwned: s.wasClientOwned,
    purchasePrice: s.purchasePrice,
    recordedCosts: s.recordedCosts,
    profit: s.profit,
    notes: s.notes,
    voided: s.voided || false,
    createdAt: s.createdAt,
  };
}
export const toSaleListDto = (items) => items.map(toSaleDto);
