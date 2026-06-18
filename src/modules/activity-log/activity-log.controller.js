import { activityLogService } from "./activity-log.service.js";
import { toActivityLogListDto } from "./activity-log.dto.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const activityLogController = {
  list: asyncHandler(async (req, res) => {
    const { page, limit, userId, action } = req.validated.query;
    const result = await activityLogService.list({
      page,
      limit,
      userId,
      action,
    });
    sendSuccess(res, {
      data: toActivityLogListDto(result.items),
      meta: {
        total: result.total,
        pages: result.totalPages,
        page: result.page,
      },
    });
  }),
};

export { activityLogController };
