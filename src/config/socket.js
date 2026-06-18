import jwt from "jsonwebtoken";
import { env } from "./env.js";
import { logger } from "./logger.js";

/**
 * Minimal Socket.IO setup. Authenticated clients join a personal room
 * (`user:<id>`) so the server can push real-time events (task updates,
 * health alerts, billing reminders) to specific users in later phases.
 */
export function setupSocketHandlers(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.query?.token;
      if (!token) return next();
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
      socket.userId = payload.sub;
      socket.userRole = payload.role;
      next();
    } catch {
      next();
    }
  });

  io.on("connection", (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
      if (socket.userRole) socket.join(`role:${socket.userRole}`);
    }

    socket.on("disconnect", () => {
      logger.debug({ id: socket.id }, "socket disconnected");
    });
  });
}
