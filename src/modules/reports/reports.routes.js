import express from "express";
import { authenticate } from "../../middlewares/auth.js";
import { requirePermission } from "../../middlewares/role.middleware.js";
import { PERMISSIONS } from "../../config/roles.js";
import { reportsService } from "./reports.service.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";

const router = express.Router();
router.use(authenticate);
router.use(requirePermission(PERMISSIONS.VIEW_REPORTS));

router.get(
  "/overview",
  asyncHandler(async (req, res) =>
    sendSuccess(res, { data: await reportsService.overview() }),
  ),
);
router.get(
  "/farm",
  asyncHandler(async (req, res) =>
    sendSuccess(res, { data: await reportsService.farm() }),
  ),
);
router.get(
  "/financial",
  asyncHandler(async (req, res) =>
    sendSuccess(res, {
      data: await reportsService.financial({
        from: req.query.from,
        to: req.query.to,
      }),
    }),
  ),
);
router.get(
  "/operational",
  asyncHandler(async (req, res) =>
    sendSuccess(res, { data: await reportsService.operational() }),
  ),
);

router.get(
  "/export",
  asyncHandler(async (req, res) => {
    const type = ["goats", "sales", "transactions"].includes(req.query.type)
      ? req.query.type
      : "transactions";
    const csv = await reportsService.exportCsv(type);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${type}-export.csv"`,
    );
    res.send(csv);
  }),
);

export default router;
