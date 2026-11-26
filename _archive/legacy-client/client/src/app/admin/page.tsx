"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { getAdminOrders, getAdminReservations, getAdminMessages } from "@/lib/data";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { AdminMessage, AdminOrder, AdminReservation } from "@/lib/types";

export default function AdminOverviewPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [reservations, setReservations] = useState<AdminReservation[]>([]);
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAdminOrders(), getAdminReservations(), getAdminMessages()])
      .then(([o, r, m]) => {
        setOrders(o);
        setReservations(r);
        setMessages(m);
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
    const todaysOrders = orders.filter((o) => o.createdAt.slice(0, 10) === today);
    const revenue = orders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0);
    const pending = orders.filter((o) => !["delivered", "cancelled", "completed"].includes(o.status)).length;
    return {
      totalOrders: orders.length,
      todaysOrders: todaysOrders.length,
      revenue,
      pending,
      unreadMessages: messages.filter((m) => !m.isRead).length,
      pendingReservations: reservations.filter((r) => r.status === "pending").length,
    };
  }, [orders, messages, reservations]);

  if (loading) {
    return <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-3xl bg-white" />)}</div>;
  }

  return (
    <main className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Overview</p>
        <h1 className="font-display text-3xl font-bold">AURELIA Dashboard</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          { label: "Total orders", value: stats.totalOrders },
          { label: "Today's orders", value: stats.todaysOrders },
          { label: "Active orders", value: stats.pending },
          { label: "Revenue (paid)", value: formatPrice(stats.revenue) },
          { label: "Pending reservations", value: stats.pendingReservations },
          { label: "Unread messages", value: stats.unreadMessages },
        ].map((card) => (
          <div key={card.label} className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-brand-100">
            <p className="text-sm text-ink/55">{card.label}</p>
            <p className="mt-2 font-display text-3xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-brand-100">
        <h2 className="mb-4 font-display text-xl font-bold">Recent orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-left text-ink/50">
              <tr><th className="py-2">Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Time</th></tr>
            </thead>
            <tbody>
              {orders.slice(0, 10).map((order) => (
                <tr key={order.id} className="border-t border-brand-100">
                  <td className="py-3 font-medium">{order.orderNo}</td>
                  <td>{order.customerName}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td>{formatPrice(order.total)}</td>
                  <td className="text-ink/55">{formatDateTime(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {orders.length === 0 && <p className="py-8 text-center text-ink/45">No orders yet.</p>}
        </div>
      </section>
    </main>
  );
}
