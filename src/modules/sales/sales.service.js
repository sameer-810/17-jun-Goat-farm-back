import { salesRepository } from "./sales.repository.js";
import { goatRepository } from "../goat/goat.repository.js";
import { financeRepository } from "../finance/finance.repository.js";
import { financeService } from "../finance/finance.service.js";
import { billingRepository } from "../billing/billing.repository.js";
import { getNextSequence } from "../common/counter.model.js";
import { AppError } from "../../utils/AppError.js";

class SalesService {
  async createBuyer(payload) {
    // S5: dedupe by phone so we don't accumulate duplicate buyer rows.
    if (payload.phone) {
      const existing = await salesRepository.findBuyerByPhone(payload.phone);
      if (existing) return existing;
    }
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
  async updateBuyer(id, patch) {
    const buyer = await salesRepository.findBuyer(id);
    if (!buyer) throw new AppError("Buyer not found", 404);
    const update = {};
    for (const f of ["name", "phone", "address", "notes"]) {
      if (typeof patch[f] !== "undefined") update[f] = patch[f];
    }
    // S5: keep phone unique-ish — block colliding with another buyer.
    if (update.phone) {
      const other = await salesRepository.findBuyerByPhone(update.phone);
      if (other && String(other._id) !== String(id)) {
        throw new AppError("Another buyer already uses this phone", 409);
      }
    }
    return await salesRepository.updateBuyer(id, update);
  }
  async deleteBuyer(id) {
    const buyer = await salesRepository.findBuyer(id);
    if (!buyer) throw new AppError("Buyer not found", 404);
    await salesRepository.softDeleteBuyer(id);
    return { message: "Buyer removed" };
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
      // S5: dedupe auto-created buyers by phone.
      const buyer = await this.createBuyer({
        name: buyerName,
        phone: buyerPhone,
      });
      buyerId = buyer._id;
    }

    // S3: claim the goat atomically BEFORE creating the sale / posting finance.
    // If another concurrent request already sold it, abort with no side effects.
    const claimed = await salesRepository.claimGoatForSale(goat._id);
    if (!claimed) throw new AppError("Goat already sold", 400);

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

    // Stop Ad Pali billing on handover.
    if (isClientOwned) {
      await billingRepository.stopSubscription(goat._id);
    } else {
      // Farm sale → income. Store the tx id on the sale so it can be reversed.
      const tx = await financeService.record({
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
      if (tx?._id) {
        sale.financeTxId = tx._id;
        await sale.save();
      }
    }

    return await salesRepository.findSaleById(sale._id);
  }

  async getSale(id) {
    const sale = await salesRepository.findSaleById(id);
    if (!sale) throw new AppError("Sale not found", 404);
    return sale;
  }

  /**
   * S1/S2: void a sale — reverse its finance income, reactivate the goat,
   * and (for a client hand-over) restore the stopped Ad Pali subscription.
   */
  async voidSale(id, actorId) {
    const sale = await salesRepository.findSaleById(id);
    if (!sale) throw new AppError("Sale not found", 404);

    // Atomic flip so two concurrent voids can't double-reverse.
    const voided = await salesRepository.voidSale(id, actorId);
    if (!voided) throw new AppError("Sale already voided", 400);

    // Reverse the posted income (farm sales only ever post finance).
    if (voided.financeTxId) {
      await financeService.reverse(voided.financeTxId, {
        actorId,
        reason: `Void of sale ${voided.invoiceNo}`,
      });
    }

    // Goat goes back to active inventory.
    await salesRepository.reactivateGoat(voided.goatId);

    // Restore Ad Pali billing if this was a client hand-over.
    if (voided.wasClientOwned) {
      await billingRepository.reactivateSubscription(voided.goatId);
    }

    return voided;
  }

  async list(params) {
    return await salesRepository.list(params);
  }

  async stats() {
    return await salesRepository.stats();
  }
}

export const salesService = new SalesService();
