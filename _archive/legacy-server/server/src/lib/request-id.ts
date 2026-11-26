/** Reads the request ID that pino-http assigned, with a safe fallback. */
import type { Request } from "express";

type RequestWithId = Request & { id?: string };

export const getRequestId = (req: Request): string =>
  (req as RequestWithId).id ?? "unknown";
