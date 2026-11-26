/** Public menu browsing plus customer reviews. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { notFound } from "../lib/errors";
import { ok } from "../lib/response";
import { menuItemDto, reviewDto } from "../lib/serializers";
import { authenticate, type AuthRequest } from "../middleware/auth";

export const menuRouter = Router();

menuRouter.get("/categories", async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
    ok(res, categories);
  } catch (error) {
    next(error);
  }
});

menuRouter.get("/tables", async (_req, res, next) => {
  try {
    const tables = await prisma.table.findMany({ orderBy: { number: "asc" } });
    ok(res, tables);
  } catch (error) {
    next(error);
  }
});

menuRouter.get("/items", async (req, res, next) => {
  try {
    const query = z
      .object({
        search: z.string().max(100).optional(),
        category: z.string().max(60).optional(),
        veg: z.enum(["true", "false"]).optional(),
        featured: z.enum(["true", "false"]).optional(),
        sort: z.enum(["popular", "price-asc", "price-desc"]).default("popular"),
      })
      .parse(req.query);

    const items = await prisma.menuItem.findMany({
      where: {
        isAvailable: true,
        ...(query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: "insensitive" } },
                { description: { contains: query.search, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(query.category ? { category: { slug: query.category } } : {}),
        ...(query.veg ? { isVeg: query.veg === "true" } : {}),
        ...(query.featured ? { featured: query.featured === "true" } : {}),
      },
      include: { category: true },
      orderBy:
        query.sort === "price-asc"
          ? { price: "asc" }
          : query.sort === "price-desc"
            ? { price: "desc" }
            : { featured: "desc" },
    });

    ok(res, items.map(menuItemDto));
  } catch (error) {
    next(error);
  }
});

menuRouter.get("/items/:id", async (req, res, next) => {
  try {
    const item = await prisma.menuItem.findUnique({
      where: { id: String(req.params.id) },
      include: { category: true },
    });
    if (!item) throw notFound("Menu item");
    ok(res, menuItemDto(item));
  } catch (error) {
    next(error);
  }
});

menuRouter.get("/reviews", async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    ok(res, reviews.map(reviewDto));
  } catch (error) {
    next(error);
  }
});

menuRouter.post("/reviews", authenticate, async (req: AuthRequest, res, next) => {
  try {
    const input = z
      .object({
        menuItemId: z.string().optional(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().min(2).max(500),
      })
      .parse(req.body);
    const review = await prisma.review.create({
      data: { ...input, userId: req.user!.sub },
      include: { user: { select: { name: true } } },
    });
    ok(res, reviewDto(review), { status: 201 });
  } catch (error) {
    next(error);
  }
});
