import { salesRepository } from "./sales.repository.js";
import { goatRepository } from "../goat/goat.repository.js";
import { financeRepository } from "../finance/finance.repository.js";
import { financeService } from "../finance/finance.service.js";
import { billingRepository } from "../billing/billing.repository.js";
import { getNextSequence } from "../common/counter.model.js";
import { AppError } from "../../utils/AppError.js";

class SalesService {
  async createBuyer(payload) {
    return await salesRepository.createBuyer({
      name: payload.name,
      phone: payload.phone || "",
      address: payload.address || "",
      notes: payload.notes || "",
    });
  }
  async listBuyers(search) {
    return await salesRepository.listBuyers(search);
  }

  /**
   * Sells a goat: records the sale, marks the goat sold, posts a finance
   * income entry, and (for a client-owned goat) stops Ad Pali billing —
   * a sale of a client's goat is a handover, no profit share.
   */
  async sellGoat(payload, actorId) {
    const goat = await goatRepository.findById(payload.goatId);
    if (!goat) throw new AppError("Goat not found", 404);
    if (goat.status === "sold") throw new AppError("Goat already sold", 400);

    const isClientOwned = goat.ownership?.type === "client";

    // resolve buyer
    let buyerId = payload.buyerId || null;
    let buyerName = payload.buyerName || "";
    let buyerPhone = payload.buyerPhone || "";
    if (buyerId) {
      const buyer = await salesRepository.findBuyer(buyerId);
      if (!buyer) throw new AppError("Buyer not found", 404);
      buyerName = buyer.name;
      buyerPhone = buyer.phone;
    } else if (buyerName) {
      const buyer = await salesRepository.createBuyer({
        name: buyerName,
        phone: buyerPhone,
      });
      buyerId = buyer._id;
    }

    // profitability (farm-owned only)
    const purchasePrice = goat.purchasePrice || 0;
    const recordedCosts = await financeRepository.sumExpensesForGoat(goat._id);
    const profit = isClientOwned
      ? 0
      : payload.salePrice - purchasePrice - recordedCosts;

    const seq = await getNextSequence("sale");
    const invoiceNo = `SALE-${String(seq).padStart(4, "0")}`;

    const sale = await salesRepository.createSale({
      invoiceNo,
      goatId: goat._id,
      goatCode: goat.goatId,
      goatName: goat.name,
      buyerId,
      buyerName,
      buyerPhone,
      salePrice: payload.salePrice,
      saleDate: payload.saleDate || new Date(),
      paymentStatus: payload.paymentStatus || "paid",
      paymentMethod: payload.paymentMethod || "cash",
      wasClientOwned: isClientOwned,
      purchasePrice,
      recordedCosts,
      profit,
      notes: payload.notes || "",
      recordedBy: actorId,
    });

    // Mark goat sold.
    await goatRepository.updateById(goat._id, { status: "sold" });

    // Stop Ad Pali billing on handover.
    if (isClientOwned) {
      await billingRepository.stopSubscription(goat._id);
    } else {
      // Farm sale → income.
      await financeService.record({
        type: "income",
        category: "goat_sale",
        amount: payload.salePrice,
        description: `Sale of ${goat.name || goat.goatId} (${invoiceNo})`,
        relatedGoat: goat._id,
        relatedSale: sale._id,
        source: "sale",
        paymentMethod: payload.paymentMethod || "cash",
        recordedBy: actorId,
      });
    }

    return await salesRepository.findSaleById(sale._id);
  }

  async getSale(id) {
    const sale = await salesRepository.findSaleById(id);
    if (!sale) throw new AppError("Sale not found", 404);
    return sale;
  }

  async list(params) {
    return await salesRepository.list(params);
  }

  async stats() {
    return await salesRepository.stats();
  }
}

export const salesService = new SalesService();
