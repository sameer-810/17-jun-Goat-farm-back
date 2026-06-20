import { salesService } from "./sales.service.js";
import {
  toSaleDto,
  toSaleListDto,
  toBuyerDto,
  toBuyerListDto,
} from "./sales.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const salesController = {
  createBuyer: asyncHandler(async (req, res) => {
    const buyer = await salesService.createBuyer(req.validated.body);
    sendSuccess(res, { statusCode: 201, data: toBuyerDto(buyer) });
  }),

  listBuyers: asyncHandler(async (req, res) => {
    const items = await salesService.listBuyers(req.validated.query.search);
    sendSuccess(res, { data: toBuyerListDto(items) });
  }),

  updateBuyer: asyncHandler(async (req, res) => {
    const buyer = await salesService.updateBuyer(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toBuyerDto(buyer) });
  }),

  deleteBuyer: asyncHandler(async (req, res) => {
    const result = await salesService.deleteBuyer(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),

  sell: asyncHandler(async (req, res) => {
    const sale = await salesService.sellGoat(req.validated.body, req.user.id);
    activityLogService.record(req, {
      action: "sales.sell",
      entityType: "Sale",
      entityId: sale._id,
      description: `Sold ${sale.goatName || sale.goatCode} for ₹${sale.salePrice}`,
    });
    sendSuccess(res, { statusCode: 201, data: toSaleDto(sale) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await salesService.list(req.validated.query);
    sendSuccess(res, {
      data: toSaleListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const sale = await salesService.getSale(req.validated.params.id);
    sendSuccess(res, { data: toSaleDto(sale) });
  }),

  voidSale: asyncHandler(async (req, res) => {
    const sale = await salesService.voidSale(
      req.validated.params.id,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "sales.void",
      entityType: "Sale",
      entityId: sale._id,
      description: `Voided sale ${sale.invoiceNo}`,
    });
    sendSuccess(res, { data: toSaleDto(sale) });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await salesService.stats();
    sendSuccess(res, { data });
  }),
};

export { salesController };
