/** Express application factory - exported so tests can create an app in-process. */
import express, { type Application } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { allowedOrigins, env } from "./config/env";
import { requestLogger } from "./middleware/request-logger";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { healthRouter } from "./routes/health.routes";
import { authRouter } from "./routes/auth.routes";
import { menuRouter } from "./routes/menu.routes";
import { orderRouter } from "./routes/order.routes";
import { reservationRouter } from "./routes/reservation.routes";
import { couponRouter } from "./routes/coupon.routes";
import { adminRouter } from "./routes/admin.routes";

export function createApp(): Application {
  const app = express();

  // Security baseline: hide the framework header, set safe HTTP headers,
  // and only allow known browser origins to call this cookie-authenticated API.
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Required when deployed behind a reverse proxy.
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    }),
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());
  app.use(requestLogger);

  const apiLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: "RATE_LIMITED", message: "Too many requests. Please try again shortly." },
    },
  });
  app.use("/api", apiLimiter);

  // Feature routes.
  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/menu", menuRouter);
  app.use("/api/orders", orderRouter);
  app.use("/api/reservations", reservationRouter);
  app.use("/api/coupons", couponRouter);
  app.use("/api/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
