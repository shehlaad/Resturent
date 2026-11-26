/** Customer orders and staff status updates. Totals are always recomputed here. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { forbidden, notFound } from "../lib/errors";
import { ok } from "../lib/response";
import { orderDto } from "../lib/serializers";
import { emitNewOrder, emitOrderStatus } from "../realtime/socket";
import { calculateOrder } from "../services/pricing";
import { authenticate, requireRole, type AuthRequest } from "../middleware/auth";

export const orderRouter = Router();

const orderInclude = {
  items: true,
  payment: true,
  user: { select: { id: true, name: true, email: true } },
  table: true,
} as const;

const createOrderSchema = z.object({
  items: z
    .array(z.object({ menuItemId: z.string().min(1), quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(50),
  type: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]),
  address: z.string().max(250).optional(),
  phone: z.string().max(25).optional(),
  notes: z.string().max(300).optional(),
  tableId: z.string().optional(),
  couponCode: z.string().max(30).optional(),
  paymentMethod: z.enum(["CASH", "CARD"]).default("CASH"),
});

const statusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PREPARING",
    "READY",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
});

orderRouter.use(authenticate);

orderRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = createOrderSchema.parse(req.body);
    const priced = await calculateOrder(input);

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          userId: req.user!.sub,
          type: input.type,
          status: "PENDING",
          address: input.address,
          phone: input.phone,
          notes: input.notes,
          tableId: input.tableId,
          couponCode: input.couponCode,
          subtotal: priced.subtotal,
          discount: priced.discount,
          deliveryFee: priced.deliveryFee,
          tax: priced.tax,
          total: priced.total,
          items: { create: priced.lines },
          payment: {
            create: {
              method: input.paymentMethod,
              amount: priced.total,
              status: "PENDING",
            },
          },
        },
        include: orderInclude,
      });
      if (input.couponCode) {
        await tx.coupon.update({
          where: { code: input.couponCode },
          data: { usedCount: { increment: 1 } },
        });
      }
      return created;
    });

    emitNewOrder(orderDto(order));
    ok(res, orderDto(order), { status: 201 });
  } catch (error) {
    next(error);
  }
});

orderRouter.get("/all", requireRole("ADMIN", "STAFF"), async (_req, res, next) => {
  try {
    const orders = await prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: "desc" } });
    ok(res, orders.map(orderDto));
  } catch (error) {
    next(error);
  }
});

orderRouter.get("/mine", async (req: AuthRequest, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.sub },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    });
    ok(res, orders.map(orderDto));
  } catch (error) {
    next(error);
  }
});

orderRouter.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: String(req.params.id) }, include: orderInclude });
    if (!order) throw notFound("Order");
    if (order.userId !== req.user!.sub && !["ADMIN", "STAFF"].includes(req.user!.role)) {
      throw forbidden("This order belongs to another customer");
    }
    ok(res, orderDto(order));
  } catch (error) {
    next(error);
  }
});

orderRouter.patch(
  "/:id/status",
  requireRole("ADMIN", "STAFF"),
  async (req: AuthRequest, res, next) => {
    try {
      const { status } = statusSchema.parse(req.body);
      const order = await prisma.order.update({
        where: { id: String(req.params.id) },
        data: { status },
        include: orderInclude,
      });
      emitOrderStatus(orderDto(order));
      ok(res, orderDto(order));
    } catch (error) {
      next(error);
    }
  },
);
