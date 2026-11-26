/** Socket.io: kitchen gets new orders, customers get live status changes. */
import type { Server as HttpServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { allowedOrigins } from "../config/env";
import { ACCESS_COOKIE, verifyAccessToken, type TokenPayload } from "../lib/token";

let io: SocketServer | null = null;

function tokenFromCookie(header: string | undefined): string | null {
  if (!header) return null;
  const pair = header
    .split(";")
    .map((part) => part.trim().split("="))
    .find(([name]) => name === ACCESS_COOKIE);
  return pair?.[1] ? decodeURIComponent(pair[1]) : null;
}

export function initRealtime(httpServer: HttpServer): void {
  io = new SocketServer(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  });

  io.use((socket, next) => {
    const payload = verifyAccessToken(tokenFromCookie(socket.handshake.headers.cookie) ?? "");
    if (!payload) {
      next(new Error("Unauthorized"));
      return;
    }
    (socket.data as { user?: TokenPayload }).user = payload;
    next();
  });

  io.on("connection", (socket) => {
    const user = (socket.data as { user: TokenPayload }).user;
    socket.join(`user:${user.sub}`);
    if (user.role === "ADMIN" || user.role === "STAFF") socket.join("staff");
  });
}

export function emitNewOrder(order: unknown): void {
  io?.to("staff").emit("order:new", order);
}

export function emitOrderStatus(order: unknown): void {
  io?.to("staff").emit("order:status", order);
  if (order && typeof order === "object" && "userId" in order) {
    io?.to(`user:${String(order.userId)}`).emit("order:status", order);
  }
}
