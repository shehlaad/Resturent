/** Authentication and role-based authorization middleware. */
import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { forbidden, unauthorized } from "../lib/errors";
import { ACCESS_COOKIE, verifyAccessToken, type TokenPayload } from "../lib/token";

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

export function authenticate(req: AuthRequest, _res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.[ACCESS_COOKIE] as string | undefined;
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const payload = verifyAccessToken(cookieToken ?? bearerToken ?? "");

  if (!payload) {
    next(unauthorized("Please log in to continue"));
    return;
  }

  req.user = payload;
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(forbidden());
      return;
    }
    next();
  };
}
