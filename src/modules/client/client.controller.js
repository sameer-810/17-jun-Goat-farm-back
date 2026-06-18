import { clientService } from "./client.service.js";
import { toClientDto, toClientListDto } from "./client.dto.js";
import { toGoatListDto } from "../goat/goat.dto.js";
import {
  toSubscriptionListDto,
  toInvoiceListDto,
} from "../billing/billing.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const clientController = {
  onboard: asyncHandler(async (req, res) => {
    const profile = await clientService.onboard(req.validated.body);
    activityLogService.record(req, {
      action: "client.onboard",
      entityType: "ClientProfile",
      entityId: profile._id,
      description: `Onboarded ${profile.userId?.email}`,
    });
    sendSuccess(res, { statusCode: 201, data: toClientDto(profile) });
  }),

  list: asyncHandler(async (req, res) => {
    const items = await clientService.list();
    sendSuccess(res, { data: toClientListDto(items) });
  }),

  profile: asyncHandler(async (req, res) => {
    const data = await clientService.profile(req.validated.params.userId);
    sendSuccess(res, {
      data: {
        client: toClientDto(data.profile),
        goats: toGoatListDto(data.goats),
        subscriptions: toSubscriptionListDto(data.subscriptions),
        invoices: toInvoiceListDto(data.invoices),
      },
    });
  }),

  update: asyncHandler(async (req, res) => {
    const profile = await clientService.update(
      req.validated.params.userId,
      req.validated.body,
    );
    sendSuccess(res, { data: toClientDto(profile) });
  }),

  assignGoat: asyncHandler(async (req, res) => {
    const sub = await clientService.assignGoat(
      req.validated.params.userId,
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "client.assign_goat",
      entityType: "AdPaliSubscription",
      entityId: sub._id,
      description: `Goat on ${sub.packageName} (₹${sub.monthlyAmount})`,
    });
    sendSuccess(res, {
      statusCode: 201,
      data: {
        id: String(sub._id),
        packageName: sub.packageName,
        monthlyAmount: sub.monthlyAmount,
      },
    });
  }),

  unassignGoat: asyncHandler(async (req, res) => {
    const result = await clientService.unassignGoat(req.validated.body.goatId);
    sendSuccess(res, { data: result });
  }),
};

export { clientController };
