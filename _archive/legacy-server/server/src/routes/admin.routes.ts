/** Admin-only management endpoints and dashboard numbers. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { notFound } from "../lib/errors";
import { ok } from "../lib/response";
import { menuItemDto, orderDto, userDto } from "../lib/serializers";
import { authenticate, requireRole } from "../middleware/auth";

export const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.use(requireRole("ADMIN"));

const itemSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().min(5).max(500),
  price: z.number().positive(),
  image: z.string().max(500).optional(),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  featured: z.boolean().default(false),
  tags: z.array(z.string().max(30)).default([]),
  categoryId: z.string().min(1),
});

adminRouter.get("/stats", async (_req, res, next) => {
  try {
    const [orders, statusRows, topRows, users, tables] = await Promise.all([
      prisma.order.findMany({ include: { items: true, payment: true } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.orderItem.groupBy({
        by: ["menuItemId", "name"],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
      prisma.user.count(),
      prisma.table.count(),
    ]);

    const revenue = orders.reduce((sum, order) => sum + Number(order.total), 0);
    const today = new Date();
    const dailySales = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));
      const key = day.toISOString().slice(0, 10);
      const value = orders
        .filter((order) => order.createdAt.toISOString().slice(0, 10) === key)
        .reduce((sum, order) => sum + Number(order.total), 0);
      return { date: key, sales: Math.round(value * 100) / 100 };
    });

    ok(res, {
      totalOrders: orders.length,
      totalRevenue: Math.round(revenue * 100) / 100,
      averageOrder: orders.length ? Math.round((revenue / orders.length) * 100) / 100 : 0,
      users,
      tables,
      ordersByStatus: statusRows.map((row) => ({ status: row.status, count: row._count._all })),
      topItems: topRows.map((row) => ({ name: row.name, quantity: row._sum.quantity ?? 0 })),
      dailySales,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/orders", async (_req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      include: { items: true, payment: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    ok(res, orders.map(orderDto));
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/users", async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, phone: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    ok(res, users.map(userDto));
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/categories", async (_req, res, next) => {
  try {
    ok(res, await prisma.category.findMany({ orderBy: { sortOrder: "asc" } }));
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/categories", async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().min(2).max(60),
        slug: z.string().min(2).max(60),
        description: z.string().max(200).optional(),
        image: z.string().max(500).optional(),
      })
      .parse(req.body);
    ok(res, await prisma.category.create({ data: input }), { status: 201 });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/menu-items", async (_req, res, next) => {
  try {
    const items = await prisma.menuItem.findMany({ include: { category: true }, orderBy: { name: "asc" } });
    ok(res, items.map(menuItemDto));
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/menu-items", async (req, res, next) => {
  try {
    const item = await prisma.menuItem.create({ data: itemSchema.parse(req.body), include: { category: true } });
    ok(res, menuItemDto(item), { status: 201 });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/menu-items/:id", async (req, res, next) => {
  try {
    const item = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: itemSchema.partial().parse(req.body),
      include: { category: true },
    });
    ok(res, menuItemDto(item));
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/menu-items/:id", async (req, res, next) => {
  try {
    // Soft-delete: keeps old order history intact.
    const item = await prisma.menuItem.update({ where: { id: req.params.id }, data: { isAvailable: false } });
    ok(res, { id: item.id, isAvailable: false });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/tables", async (_req, res, next) => {
  try {
    ok(res, await prisma.table.findMany({ orderBy: { number: "asc" } }));
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/tables", async (req, res, next) => {
  try {
    const input = z
      .object({
        number: z.number().int().positive(),
        seats: z.number().int().positive().default(4),
        location: z.string().max(80).optional(),
      })
      .parse(req.body);
    ok(res, await prisma.table.create({ data: input }), { status: 201 });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/tables/:id", async (req, res, next) => {
  try {
    const input = z
      .object({
        seats: z.number().int().positive().optional(),
        location: z.string().max(80).optional(),
        status: z.enum(["AVAILABLE", "OCCUPIED", "RESERVED"]).optional(),
      })
      .parse(req.body);
    ok(res, await prisma.table.update({ where: { id: req.params.id }, data: input }));
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/reservations", async (_req, res, next) => {
  try {
    ok(res, await prisma.reservation.findMany({ orderBy: { date: "desc" } }));
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/categories/:id", async (req, res, next) => {
  try {
    const category = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!category) throw notFound("Category");
    ok(res, category);
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/categories/:id", async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().min(2).max(60).optional(),
        description: z.string().max(200).optional(),
        image: z.string().max(500).optional(),
        sortOrder: z.number().int().optional(),
      })
      .parse(req.body);
    ok(res, await prisma.category.update({ where: { id: req.params.id }, data: input }));
  } catch (error) {
    next(error);
  }
});
