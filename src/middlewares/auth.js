import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../config/logger.js";
import { runGlobal, runWithFarm } from "../config/tenantContext.js";
import { userRepository } from "../modules/user/user.repository.js";

async function authenticate(req, _res, next) {
  let user;
  try {
    const authHeader = req.headers.authorization || "";
    const [, token] = authHeader.split(" ");

    if (!token) return next(new AppError("Unauthorized", 401));

    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    // The farm isn't known until the user is loaded, so this one lookup is
    // global; everything after it runs inside the user's farm.
    user = await runGlobal(() => userRepository.findById(payload.sub));
  } catch (err) {
    if (env.NODE_ENV !== "production") {
      logger.debug(err, "Authentication error");
    }
    return next(new AppError("Unauthorized", 401));
  }

  if (!user || user.isDeleted) return next(new AppError("Unauthorized", 401));
  if (!user.isActive) return next(new AppError("Account disabled", 403));
  if (!user.farmId) return next(new AppError("Unauthorized", 401));

  req.user = {
    id: String(user._id),
    role: user.role,
    email: user.email,
    name: `${user.firstName} ${user.lastName}`,
    language: user.language || "en",
    permissions: user.permissions || [],
    deniedPermissions: user.deniedPermissions || [],
    clientId: user.clientId ? String(user.clientId) : null,
    farmId: String(user.farmId),
  };

  // Every database call for the rest of this request is narrowed to this
  // user's farm (see config/tenantPlugin.js).
  runWithFarm(user.farmId, () => next());
}

export { authenticate };
