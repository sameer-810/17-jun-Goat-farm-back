import http from "http";
import { Server as SocketIOServer } from "socket.io";
import app from "./src/app.js";
import { env } from "./src/config/env.js";
import { connectDb } from "./src/config/db.js";
import { logger } from "./src/config/logger.js";
import { setupSocketHandlers } from "./src/config/socket.js";
import { startHealthReminderCron } from "./src/modules/health/health.cron.js";
import { startBillingCron } from "./src/modules/billing/billing.cron.js";

async function bootstrap() {
  await connectDb();

  startHealthReminderCron();
  startBillingCron();

  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: env.CORS_ORIGIN
        ? env.CORS_ORIGIN.split(",").map((s) => s.trim())
        : true,
      credentials: true,
    },
  });

  setupSocketHandlers(io);
  app.set("io", io);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "Goat Farm API listening");
  });
}

bootstrap().catch((err) => {
  logger.fatal(err, "Failed to start server");
  process.exit(1);
});
