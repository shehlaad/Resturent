/** Structured JSON logger. Secrets and cookies are redacted automatically. */
import pino from "pino";
import { env } from "./env";

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "*.password",
      "req.body.password",
      "token",
      "*.token",
    ],
    censor: "[REDACTED]",
  },
  base: {
    service: "restaurant-api",
    env: env.NODE_ENV,
  },
});
