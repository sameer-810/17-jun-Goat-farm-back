import { financeService } from "./finance.service.js";
import { toTransactionDto, toTransactionListDto } from "./finance.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const financeController = {
  create: asyncHandler(async (req, res) => {
    const tx = await financeService.createManual(
      req.validated.body,
      req.user.id,
    );
    activityLogService.record(req, {
      action: "finance.create",
      entityType: "Transaction",
      entityId: tx._id,
      description: `${tx.type} ${tx.category} ₹${tx.amount}`,
    });
    sendSuccess(res, { statusCode: 201, data: toTransactionDto(tx) });
  }),

  list: asyncHandler(async (req, res) => {
    const result = await financeService.list(req.validated.query);
    sendSuccess(res, {
      data: toTransactionListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  update: asyncHandler(async (req, res) => {
    const tx = await financeService.update(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toTransactionDto(tx) });
  }),

  remove: asyncHandler(async (req, res) => {
    const result = await financeService.remove(req.validated.params.id);
    sendSuccess(res, { data: result });
  }),

  pnl: asyncHandler(async (req, res) => {
    const data = await financeService.pnl(req.validated.query);
    sendSuccess(res, { data });
  }),

  goatProfitability: asyncHandler(async (req, res) => {
    const data = await financeService.goatProfitability(
      req.validated.params.goatId,
    );
    sendSuccess(res, { data });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await financeService.stats();
    sendSuccess(res, { data });
  }),
};

export { financeController };
