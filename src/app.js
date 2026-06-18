import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import rateLimit from "express-rate-limit";
import path from "path";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { sendSuccess } from "./utils/response.js";
import { notFoundHandler } from "./middlewares/notFoundHandler.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { requestContextProvider } from "./middlewares/requestContextProvider.js";
import routes from "./routes/index.js";

const app = express();

const corsOrigin = env.CORS_ORIGIN
  ? env.CORS_ORIGIN.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : env.NODE_ENV === "production"
    ? []
    : true;

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origin === "null" ||
        corsOrigin === true ||
        corsOrigin.includes(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

// Razorpay webhook needs the raw body for signature verification.
app.use("/api/v1/webhooks/razorpay", express.raw({ type: "application/json" }));

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(requestContextProvider);
app.use(pinoHttp({ logger, autoLogging: true, genReqId: (req) => req.id }));
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
);

// Serve uploaded media (goat photos, task proof, documents)
app.use("/uploads", express.static(path.resolve(env.UPLOAD_DIR)));

app.get("/health", (_req, res) =>
  sendSuccess(res, { data: { status: "ok", service: "goat-farm-api" } }),
);

app.use("/api/v1", routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
