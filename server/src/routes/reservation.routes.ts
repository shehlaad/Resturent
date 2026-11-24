/** Table reservations: customers create, staff review and confirm. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { ok } from "../lib/response";
import { reservationDto } from "../lib/serializers";
import { authenticate, requireRole, type AuthRequest } from "../middleware/auth";

export const reservationRouter = Router();

const createSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(6).max(25),
  date: z.string().date(),
  time: z.string().min(4).max(8),
  guests: z.number().int().min(1).max(20),
  notes: z.string().max(300).optional(),
});

reservationRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = createSchema.parse(req.body);
    const reservation = await prisma.reservation.create({
      data: {
        ...input,
        date: new Date(`${input.date}T00:00:00Z`),
      },
    });
    ok(res, reservationDto(reservation), { status: 201 });
  } catch (error) {
    next(error);
  }
});

reservationRouter.get("/", authenticate, requireRole("ADMIN", "STAFF"), async (_req, res, next) => {
  try {
    const reservations = await prisma.reservation.findMany({ orderBy: { date: "desc" } });
    ok(res, reservations.map(reservationDto));
  } catch (error) {
    next(error);
  }
});

reservationRouter.patch(
  "/:id/status",
  authenticate,
  requireRole("ADMIN", "STAFF"),
  async (req, res, next) => {
    try {
      const { status } = z
        .object({ status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]) })
        .parse(req.body);
      const reservation = await prisma.reservation.update({
        where: { id: String(req.params.id) },
        data: { status },
      });
      ok(res, reservationDto(reservation));
    } catch (error) {
      next(error);
    }
  },
);
