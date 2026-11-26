/**
 * Health endpoints.
 *  - GET /api/health      -> liveness: "is the process running?"
 *  - GET /api/health/ready -> readiness: "can it reach the database?"
 * Separating them lets a load balancer restart a dead process without taking
 * traffic away from an instance that is merely waiting on the database.
 */
import { Router } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../lib/errors";
import { ok } from "../lib/response";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  ok(res, {
    status: "ok",
    service: "restaurant-api",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get("/ready", async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    ok(res, { status: "ready", database: "connected" });
  } catch {
    next(new AppError(503, "DATABASE_UNAVAILABLE", "Database is not reachable yet"));
  }
});
