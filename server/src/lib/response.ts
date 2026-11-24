/** A single, predictable JSON envelope for every successful response. */
import type { Response } from "express";

export interface ApiMeta {
  [key: string]: unknown;
}

export function ok<T>(
  res: Response,
  data: T,
  options: { meta?: ApiMeta; status?: number } = {},
): Response {
  const { meta, status = 200 } = options;
  return res.status(status).json({
    success: true,
    data,
    ...(meta ? { meta } : {}),
  });
}
