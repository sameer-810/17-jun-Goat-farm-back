import { randomUUID } from "crypto";

/**
 * Attaches a stable request id (used by pino-http) and captures the client
 * IP + user agent for audit logging.
 */
function requestContextProvider(req, _res, next) {
  req.id = req.headers["x-request-id"] || randomUUID();
  req.clientIp =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    "";
  next();
}

export { requestContextProvider };
