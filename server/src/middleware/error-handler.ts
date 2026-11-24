/**
 * Centralized error handling.
 *
 * Routes never write raw error responses themselves. They throw (or call
 * next(error)) and this module turns the error into one consistent envelope:
 *   { success: false, error: { code, message, details?, requestId } }
 */
import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";
import { getRequestId } from "../lib/request-id";
import { logger } from "../config/logger";

/** Last-resort handler for unknown URLs. */
export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `${req.method} ${req.originalUrl} is not a valid endpoint`,
      requestId: getRequestId(req),
    },
  });
};

function normalizeError(error: unknown): {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
} {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details,
    };
  }

  if (error instanceof ZodError) {
    return {
      statusCode: 422,
      code: "VALIDATION_ERROR",
      message: "The request contains invalid data",
      details: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }

  // express.json() throws this when the body is not valid JSON.
  if (error instanceof SyntaxError && "body" in error) {
    return { statusCode: 400, code: "INVALID_JSON", message: "Request body must be valid JSON" };
  }

  const maybeBodyParserError = error as { type?: string };
  if (maybeBodyParserError?.type === "entity.too.large") {
    return { statusCode: 413, code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" };
  }

  // Prisma: unique constraint / missing record / invalid relation.
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return {
        statusCode: 409,
        code: "DUPLICATE_VALUE",
        message: "A record with this value already exists",
        details: error.meta,
      };
    }
    if (error.code === "P2025") {
      return { statusCode: 404, code: "NOT_FOUND", message: "The requested record does not exist" };
    }
    if (error.code === "P2003") {
      return { statusCode: 400, code: "INVALID_REFERENCE", message: "A related record does not exist" };
    }
  }

  return {
    statusCode: 500,
    code: "INTERNAL_ERROR",
    message: "Something went wrong. Please try again later.",
  };
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const normalized = normalizeError(error);
  const requestId = getRequestId(req);

  if (normalized.statusCode >= 500) {
    // Log the original stack for debugging, but never send it to the client.
    logger.error({ err: error, requestId, code: normalized.code }, normalized.message);
  } else {
    logger.warn({ requestId, code: normalized.code, message: normalized.message }, "Request rejected");
  }

  res.status(normalized.statusCode).json({
    success: false,
    error: {
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details ? { details: normalized.details } : {}),
      requestId,
    },
  });
};
