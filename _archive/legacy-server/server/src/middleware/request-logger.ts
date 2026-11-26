/**
 * Logs every HTTP request as structured JSON and attaches a request ID.
 * The ID is echoed back in `X-Request-Id` so a user can quote it in bug reports.
 */
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import pinoHttp from "pino-http";
import { logger } from "../config/logger";

const httpLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers["x-request-id"];
    const id = typeof incoming === "string" && incoming.trim() ? incoming.trim() : randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  // Health probes are noisy; skip their success logs.
  autoLogging: { ignore: (req) => req.url?.startsWith("/api/health") ?? false },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
});

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  httpLogger(req, res, next);
}
