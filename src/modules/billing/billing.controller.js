import { billingService } from "./billing.service.js";
import {
  toPackageDto,
  toPackageListDto,
  toInvoiceDto,
  toInvoiceListDto,
  toPaymentListDto,
} from "./billing.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const billingController = {
  // Packages
  createPackage: asyncHandler(async (req, res) => {
    const pkg = await billingService.createPackage(req.validated.body);
    sendSuccess(res, { statusCode: 201, data: toPackageDto(pkg) });
  }),
  listPackages: asyncHandler(async (req, res) => {
    const items = await billingService.listPackages(
      req.validated.query.includeInactive,
    );
    sendSuccess(res, { data: toPackageListDto(items) });
  }),
  updatePackage: asyncHandler(async (req, res) => {
    const pkg = await billingService.updatePackage(
      req.validated.params.id,
      req.validated.body,
    );
    sendSuccess(res, { data: toPackageDto(pkg) });
  }),

  // Invoice generation
  generate: asyncHandler(async (req, res) => {
    const { period, dueInDays } = req.validated.body;
    const result = await billingService.generateForPeriod(period, dueInDays);
    activityLogService.record(req, {
      action: "billing.generate",
      description: `Generated ${result.created} invoices for ${result.period}`,
    });
    sendSuccess(res, { data: result });
  }),

  listInvoices: asyncHandler(async (req, res) => {
    const result = await billingService.listInvoices(
      req.validated.query,
      req.user,
    );
    sendSuccess(res, {
      data: toInvoiceListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),

  getInvoice: asyncHandler(async (req, res) => {
    const { invoice, payments } = await billingService.getInvoice(
      req.validated.params.id,
      req.user,
    );
    sendSuccess(res, {
      data: {
        invoice: toInvoiceDto(invoice),
        payments: toPaymentListDto(payments),
      },
    });
  }),

  startPayment: asyncHandler(async (req, res) => {
    const { invoice, order, razorpayConfigured } =
      await billingService.startPayment(req.validated.params.id, req.user);
    sendSuccess(res, {
      data: { invoice: toInvoiceDto(invoice), order, razorpayConfigured },
    });
  }),

  confirmPayment: asyncHandler(async (req, res) => {
    const invoice = await billingService.confirmPayment(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "billing.pay",
      entityType: "Invoice",
      entityId: invoice._id,
      description: `${invoice.invoiceNo} paid`,
    });
    sendSuccess(res, { data: toInvoiceDto(invoice) });
  }),

  recordOffline: asyncHandler(async (req, res) => {
    const invoice = await billingService.recordOfflinePayment(
      req.validated.params.id,
      req.validated.body,
      req.user,
    );
    activityLogService.record(req, {
      action: "billing.record_offline",
      entityType: "Invoice",
      entityId: invoice._id,
    });
    sendSuccess(res, { data: toInvoiceDto(invoice) });
  }),

  cancelInvoice: asyncHandler(async (req, res) => {
    const invoice = await billingService.cancelInvoice(req.validated.params.id);
    activityLogService.record(req, {
      action: "billing.cancel",
      entityType: "Invoice",
      entityId: invoice._id,
      description: `${invoice.invoiceNo} cancelled`,
    });
    sendSuccess(res, { data: toInvoiceDto(invoice) });
  }),

  updateInvoice: asyncHandler(async (req, res) => {
    const invoice = await billingService.updateInvoice(
      req.validated.params.id,
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "billing.update",
      entityType: "Invoice",
      entityId: invoice._id,
      description: `${invoice.invoiceNo} updated`,
    });
    sendSuccess(res, { data: toInvoiceDto(invoice) });
  }),

  reversePayment: asyncHandler(async (req, res) => {
    const invoice = await billingService.reversePayment(
      req.validated.params.id,
      req.user,
    );
    activityLogService.record(req, {
      action: "billing.reverse_payment",
      entityType: "Invoice",
      entityId: invoice._id,
      description: `${invoice.invoiceNo} payment reversed`,
    });
    sendSuccess(res, { data: toInvoiceDto(invoice) });
  }),

  myPayments: asyncHandler(async (req, res) => {
    const items = await billingService.myPayments(req.user.id);
    sendSuccess(res, { data: toPaymentListDto(items) });
  }),

  stats: asyncHandler(async (req, res) => {
    const data = await billingService.stats(req.user);
    sendSuccess(res, { data });
  }),
};

export { billingController };
