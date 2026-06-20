import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { PERMISSIONS } from "../../config/roles.js";
import { billingController } from "./billing.controller.js";
import {
  createPackageSchema,
  updatePackageSchema,
  listPackagesSchema,
  generateInvoicesSchema,
  listInvoicesSchema,
  invoiceIdParamSchema,
  confirmPaymentSchema,
  offlinePaymentSchema,
  updateInvoiceSchema,
} from "./billing.validation.js";

const router = express.Router();
const ADMIN = requirePermission(PERMISSIONS.MANAGE_BILLING);
const READ = requirePermission(
  PERMISSIONS.MANAGE_BILLING,
  PERMISSIONS.VIEW_OWN_PORTAL,
);

router.use(authenticate);

// Packages
router.get(
  "/packages",
  READ,
  validateRequest(listPackagesSchema),
  billingController.listPackages,
);
router.post(
  "/packages",
  ADMIN,
  validateRequest(createPackageSchema),
  billingController.createPackage,
);
router.patch(
  "/packages/:id",
  ADMIN,
  validateRequest(updatePackageSchema),
  billingController.updatePackage,
);

// Invoice generation (admin)
router.post(
  "/invoices/generate",
  ADMIN,
  validateRequest(generateInvoicesSchema),
  billingController.generate,
);

// Reads (admin all / client own)
router.get(
  "/invoices",
  READ,
  validateRequest(listInvoicesSchema),
  billingController.listInvoices,
);
router.get("/stats", READ, billingController.stats);
router.get("/my/payments", READ, billingController.myPayments);
router.get(
  "/invoices/:id",
  READ,
  validateRequest(invoiceIdParamSchema),
  billingController.getInvoice,
);

// Payment flow (admin or owning client)
router.post(
  "/invoices/:id/pay",
  READ,
  validateRequest(invoiceIdParamSchema),
  billingController.startPayment,
);
router.post(
  "/invoices/:id/confirm",
  READ,
  validateRequest(confirmPaymentSchema),
  billingController.confirmPayment,
);

// Offline payment (admin only)
router.post(
  "/invoices/:id/record-payment",
  ADMIN,
  validateRequest(offlinePaymentSchema),
  billingController.recordOffline,
);

// Admin invoice corrections (B1) + payment reversal (B2)
router.patch(
  "/invoices/:id",
  ADMIN,
  validateRequest(updateInvoiceSchema),
  billingController.updateInvoice,
);
router.post(
  "/invoices/:id/cancel",
  ADMIN,
  validateRequest(invoiceIdParamSchema),
  billingController.cancelInvoice,
);
router.post(
  "/invoices/:id/reverse-payment",
  ADMIN,
  validateRequest(invoiceIdParamSchema),
  billingController.reversePayment,
);

export default router;
