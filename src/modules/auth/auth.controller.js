import { authService } from "./auth.service.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { toUserDto } from "../user/user.dto.js";
import { activityLogService } from "../activity-log/activity-log.service.js";
import { runGlobal } from "../../config/tenantContext.js";
import { farmService, toFarmDto } from "../farm/farm.service.js";

/**
 * Sign-in, sign-up and recovery happen before we know the person's farm, so
 * they look users up across all farms. Activity logs are written to the
 * user's own farm.
 */
const globalHandler = (fn) =>
  asyncHandler((req, res, next) => runGlobal(() => fn(req, res, next)));

function recordForUser(req, user, entry) {
  activityLogService.record(req, { ...entry, farmId: user.farmId });
}

async function farmDtoFor(user) {
  return toFarmDto(await farmService.getById(user.farmId), user.role);
}

const authController = {
  register: globalHandler(async (req, res) => {
    const { user, farm, accessToken, refreshToken } =
      await authService.register(req.validated.body);
    recordForUser(req, user, {
      action: "auth.register",
      entityType: "User",
      entityId: user._id,
      description: `Registered as ${user.role}`,
    });
    sendSuccess(res, {
      statusCode: 201,
      data: {
        user: toUserDto(user),
        farm: toFarmDto(farm, user.role),
        accessToken,
        refreshToken,
      },
    });
  }),

  login: globalHandler(async (req, res) => {
    const { email, password } = req.validated.body;
    const { user, accessToken, refreshToken } = await authService.login({
      email,
      password,
    });
    recordForUser(req, user, {
      action: "auth.login",
      entityType: "User",
      entityId: user._id,
      description: `${user.email} logged in`,
    });
    sendSuccess(res, {
      data: {
        user: toUserDto(user),
        farm: await farmDtoFor(user),
        accessToken,
        refreshToken,
      },
    });
  }),

  refresh: globalHandler(async (req, res) => {
    const { refreshToken } = req.validated.body;
    const { accessToken, refreshToken: newRefreshToken } =
      await authService.refreshToken(refreshToken);
    sendSuccess(res, { data: { accessToken, refreshToken: newRefreshToken } });
  }),

  logout: globalHandler(async (req, res) => {
    const result = await authService.logout(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  forgotPassword: globalHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  resetPassword: globalHandler(async (req, res) => {
    const result = await authService.resetPassword(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  verifyEmail: globalHandler(async (req, res) => {
    const result = await authService.verifyEmail(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  resendVerification: globalHandler(async (req, res) => {
    const result = await authService.resendVerification(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  requestOtp: globalHandler(async (req, res) => {
    const result = await authService.requestOtp(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  verifyOtp: globalHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.verifyOtp(
      req.validated.body,
    );
    recordForUser(req, user, {
      action: "auth.login_otp",
      entityType: "User",
      entityId: user._id,
      description: `${user.email} logged in via OTP`,
    });
    sendSuccess(res, {
      data: {
        user: toUserDto(user),
        farm: await farmDtoFor(user),
        accessToken,
        refreshToken,
      },
    });
  }),
};

export { authController };
