/** Coupon lookup. The final discount is always recalculated when the order is placed. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { ok } from "../lib/response";

export const couponRouter = Router();

couponRouter.post("/validate", async (req, res, next) => {
  try {
    const { code } = z.object({ code: z.string().min(2).max(30) }).parse(req.body);
    const coupon = await prisma.coupon.findUnique({ where: { code: code.toUpperCase() } });
    if (!coupon || !coupon.active) {
      ok(res, { valid: false, reason: "Invalid coupon code" });
      return;
    }
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      ok(res, { valid: false, reason: "Coupon has expired" });
      return;
    }
    ok(res, {
      valid: true,
      code: coupon.code,
      description: coupon.description,
      type: coupon.type,
      value: Number(coupon.value),
      minOrder: Number(coupon.minOrder),
    });
  } catch (error) {
    next(error);
  }
});

couponRouter.get("/", async (_req, res, next) => {
  try {
    const coupons = await prisma.coupon.findMany({
      where: { active: true },
      select: { code: true, description: true, type: true, value: true, minOrder: true },
    });
    ok(res, coupons.map((coupon) => ({ ...coupon, value: Number(coupon.value), minOrder: Number(coupon.minOrder) })));
  } catch (error) {
    next(error);
  }
});
