import { AppError } from "../utils/AppError.js";
import { userHasPermission, ROLES } from "../config/roles.js";

function authorizeRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError("Unauthorized", 401));
    if (!roles.includes(req.user.role))
      return next(new AppError("Forbidden", 403));
    next();
  };
}

/**
 * Permission-based gate. Owners always pass. Everyone else must have the
 * permission in their resolved set (role defaults + grants − denials).
 */
function requirePermission(...permissions) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError("Unauthorized", 401));
    if (req.user.role === ROLES.OWNER) return next();
    const ok = permissions.some((p) => userHasPermission(req.user, p));
    if (!ok) return next(new AppError("Forbidden", 403));
    next();
  };
}

export { authorizeRoles, requirePermission };
