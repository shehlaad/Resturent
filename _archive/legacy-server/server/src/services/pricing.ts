/**
 * Server-side pricing. The client sends only menu item IDs and quantities;
 * prices are always looked up in the database so a browser cannot change them.
 */
import type { OrderType } from "@prisma/client";
import { prisma } from "../config/prisma";
import { badRequest, conflict } from "../lib/errors";

export interface PricingInput {
  items: { menuItemId: string; quantity: number }[];
  type: OrderType;
  couponCode?: string;
}

const round = (value: number) => Math.round(value * 100) / 100;

export async function calculateOrder(input: PricingInput) {
  const ids = [...new Set(input.items.map((item) => item.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({ where: { id: { in: ids } } });

  if (menuItems.length !== ids.length) {
    throw badRequest("One or more menu items do not exist");
  }
  if (menuItems.some((item) => !item.isAvailable)) {
    throw conflict("One or more menu items are currently unavailable");
  }

  const lines = input.items.map((line) => {
    const item = menuItems.find((candidate) => candidate.id === line.menuItemId)!;
    return {
      menuItemId: item.id,
      name: item.name,
      image: item.image,
      price: Number(item.price),
      quantity: line.quantity,
    };
  });

  const subtotal = round(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));
  let discount = 0;

  if (input.couponCode) {
    const coupon = await prisma.coupon.findUnique({ where: { code: input.couponCode } });
    if (!coupon || !coupon.active) throw badRequest("This coupon is not valid");
    if (coupon.expiresAt && coupon.expiresAt < new Date()) throw badRequest("This coupon has expired");
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw badRequest("This coupon has reached its usage limit");
    }
    if (subtotal < Number(coupon.minOrder)) {
      throw badRequest(`This coupon needs a minimum order of Rs. ${Number(coupon.minOrder)}`);
    }
    discount =
      coupon.type === "PERCENT"
        ? round((subtotal * Number(coupon.value)) / 100)
        : Number(coupon.value);
  }

  discount = Math.min(discount, subtotal);
  const taxable = subtotal - discount;
  const tax = round(taxable * 0.05); // 5% tax, calculated after discounts.
  const deliveryFee = input.type === "DELIVERY" && subtotal < 500 ? 40 : 0;
  const total = round(taxable + tax + deliveryFee);

  return { lines, subtotal, discount, deliveryFee, tax, total };
}
