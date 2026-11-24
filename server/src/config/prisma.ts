/**
 * One shared PrismaClient for the whole process.
 * Creating a new client per request would exhaust the database connection pool.
 */
import { PrismaClient } from "@prisma/client";
import { env } from "./env";

export const prisma = new PrismaClient({
  log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});
