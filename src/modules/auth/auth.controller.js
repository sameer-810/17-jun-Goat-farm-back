import { authService } from "./auth.service.js";
import { sendSuccess } from "../../utils/response.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { toUserDto } from "../user/user.dto.js";
import { activityLogService } from "../activity-log/activity-log.service.js";

const authController = {
  register: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.register(
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "auth.register",
      entityType: "User",
      entityId: user._id,
      description: `Registered as ${user.role}`,
    });
    sendSuccess(res, {
      statusCode: 201,
      data: { user: toUserDto(user), accessToken, refreshToken },
    });
  }),

  login: asyncHandler(async (req, res) => {
    const { email, password } = req.validated.body;
    const { user, accessToken, refreshToken } = await authService.login({
      email,
      password,
    });
    activityLogService.record(req, {
      action: "auth.login",
      entityType: "User",
      entityId: user._id,
      description: `${user.email} logged in`,
    });
    sendSuccess(res, {
      data: { user: toUserDto(user), accessToken, refreshToken },
    });
  }),

  refresh: asyncHandler(async (req, res) => {
    const { refreshToken } = req.validated.body;
    const { accessToken, refreshToken: newRefreshToken } =
      await authService.refreshToken(refreshToken);
    sendSuccess(res, { data: { accessToken, refreshToken: newRefreshToken } });
  }),

  logout: asyncHandler(async (req, res) => {
    const result = await authService.logout(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  verifyEmail: asyncHandler(async (req, res) => {
    const result = await authService.verifyEmail(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  resendVerification: asyncHandler(async (req, res) => {
    const result = await authService.resendVerification(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  requestOtp: asyncHandler(async (req, res) => {
    const result = await authService.requestOtp(req.validated.body);
    sendSuccess(res, { data: result });
  }),

  verifyOtp: asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.verifyOtp(
      req.validated.body,
    );
    activityLogService.record(req, {
      action: "auth.login_otp",
      entityType: "User",
      entityId: user._id,
      description: `${user.email} logged in via OTP`,
    });
    sendSuccess(res, {
      data: { user: toUserDto(user), accessToken, refreshToken },
    });
  }),
};

export { authController };
