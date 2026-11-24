/** Register, login, logout and current-user endpoints. */
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { conflict, notFound, unauthorized } from "../lib/errors";
import { ok } from "../lib/response";
import { userDto } from "../lib/serializers";
import { ACCESS_COOKIE, accessCookieOptions, signAccessToken } from "../lib/token";
import { authenticate, type AuthRequest } from "../middleware/auth";

export const authRouter = Router();

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
const registerSchema = credentialsSchema.extend({ name: z.string().min(2).max(80) });

authRouter.post("/register", async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (exists) throw conflict("An account with this email already exists");

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: await bcrypt.hash(input.password, 10),
      },
    });
    const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });
    res.cookie(ACCESS_COOKIE, token, accessCookieOptions);
    ok(res, { user: userDto(user), token }, { status: 201 });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const input = credentialsSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw unauthorized("Incorrect email or password");
    }

    const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });
    res.cookie(ACCESS_COOKIE, token, accessCookieOptions);
    ok(res, { user: userDto(user), token });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(ACCESS_COOKIE, { path: "/" });
  ok(res, { loggedOut: true });
});

authRouter.get("/me", authenticate, async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
    if (!user) throw notFound("Account");
    ok(res, { user: userDto(user) });
  } catch (error) {
    next(error);
  }
});
