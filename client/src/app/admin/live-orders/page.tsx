"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Phone, MessageCircle, Printer, X } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { getAdminOrders, setPaymentStatus, subscribeToOrders, updateOrderStatus } from "@/lib/data";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { AdminOrder } from "@/lib/types";
import { useAuthStore } from "@/store/auth";

const FLOW = ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered"];
const LABELS: Record<string, string> = {
  pending: "Confirm",
  confirmed: "Start Preparing",
  preparing: "Mark Ready",
  ready: "Out for Delivery",
  out_for_delivery: "Mark Delivered",
};

function beep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.value = 0.05;
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {}
}

function printTicket(order: AdminOrder) {
  const win = window.open("", "_blank", "width=320,height=600");
  if (!win) return;
  const items = order.items.map((i) => `<tr><td>${i.quantity}x ${i.name}</td><td style="text-align:right">Rs. ${i.price * i.quantity}</td></tr>`).join("");
  win.document.write(`<!doctype html><html><head><title>${order.orderNo}</title>
  <style>body{font-family:monospace;width:80mm;margin:0;padding:8px;font-size:12px}h2{margin:0 0 4px}table{width:100%;border-collapse:collapse}td{padding:2px 0;border-bottom:1px dashed #ccc}.total{font-weight:bold;font-size:14px}</style>
  </head><body>
  <h2>AURELIA</h2><div>${order.orderNo}</div><div>${new Date(order.createdAt).toLocaleString("en-GB",{timeZone:"Asia/Karachi"})}</div>
  <hr/><div><b>${order.customerName}</b><br/>${order.customerPhone}<br/>${order.address || order.orderType}</div>
  <hr/><table>${items}</table><hr/>
  <table><tr><td>Subtotal</td><td style="text-align:right">Rs. ${order.subtotal}</td></tr>
  <tr><td>Discount</td><td style="text-align:right">-Rs. ${order.discount}</td></tr>
  <tr><td>Delivery</td><td style="text-align:right">Rs. ${order.deliveryFee}</td></tr>
  <tr><td>Tax</td><td style="text-align:right">Rs. ${order.tax}</td></tr>
  <tr class="total"><td>Total</td><td style="text-align:right">Rs. ${order.total}</td></tr></table>
  <p>Payment: ${order.paymentMethod} / ${order.paymentStatus}</p>
  ${order.notes ? `<p>Notes: ${order.notes}</p>` : ""}
  <p>Thank you!</p><script>window.print()</script></body></html>`);
  win.document.close();
}

export default function LiveOrdersPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "admin";
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [filter, setFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const knownIds = useRef<Set<string>>(new Set());
  const initialized = useRef(false);

  const load = useCallback(async (silent = false) => {
    try {
      const data = await getAdminOrders();
      if (initialized.current && !silent) {
        const newOnes = data.filter((o) => !knownIds.current.has(o.id));
        if (newOnes.length > 0) {
          beep();
          toast.info(`${newOnes.length} new order(s) received`);
        }
      }
      data.forEach((o) => knownIds.current.add(o.id));
      initialized.current = true;
      setOrders(data);
      setSelected((prev) => (prev ? data.find((o) => o.id === prev.id) ?? prev : null));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsub = subscribeToOrders(() => { void load(true); });
    return unsub;
  }, [load]);

  const filtered = useMemo(() => orders.filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (typeFilter !== "all" && o.orderType !== typeFilter) return false;
    return true;
  }), [orders, filter, typeFilter]);

  async function changeStatus(order: AdminOrder, status: string) {
    try {
      await updateOrderStatus(order.id, status);
      toast.success(`${order.orderNo} → ${status}`);
      await load(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Status update failed");
    }
  }

  async function changePayment(order: AdminOrder, paymentStatus: string) {
    try {
      await setPaymentStatus(order.id, paymentStatus);
      toast.success("Payment updated");
      await load(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment update failed");
    }
  }

  const columns = filter === "all" ? FLOW : [filter];

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Live Orders</p>
          <h1 className="font-display text-3xl font-bold">Kitchen board</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={view} onChange={(e) => setView(e.target.value as any)} className="rounded-xl border border-brand-100 px-3 py-2 text-sm">
            <option value="kanban">Kanban</option><option value="table">Table</option>
          </select>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-brand-100 px-3 py-2 text-sm">
            <option value="all">All statuses</option>
            {FLOW.concat(["cancelled"]).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-xl border border-brand-100 px-3 py-2 text-sm">
            <option value="all">All types</option>
            <option value="delivery">Delivery</option><option value="takeaway">Takeaway</option><option value="dine_in">Dine-in</option>
          </select>
        </div>
      </div>

      {loading ? <div className="h-64 animate-pulse rounded-3xl bg-white" /> : view === "kanban" ? (
        <div className="grid gap-4 xl:grid-cols-3 2xl:grid-cols-6">
          {columns.map((status) => (
            <div key={status} className="rounded-3xl bg-white p-4 ring-1 ring-brand-100">
              <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold capitalize">{status.replaceAll("_", " ")}</h2><span className="text-xs text-ink/45">{filtered.filter((o) => o.status === status).length}</span></div>
              <div className="space-y-3">
                {filtered.filter((o) => o.status === status).map((order) => {
                  const next = FLOW[FLOW.indexOf(order.status) + 1];
                  return (
                    <div key={order.id} className="rounded-2xl bg-cream p-3 text-sm">
                      <button onClick={() => setSelected(order)} className="w-full text-left">
                        <div className="flex justify-between gap-2"><span className="font-semibold">{order.orderNo}</span><span>{formatPrice(order.total)}</span></div>
                        <div className="text-ink/60">{order.customerName}</div>
                        <div className="text-xs text-ink/45">{formatDateTime(order.createdAt)}</div>
                      </button>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {next && <button onClick={() => void changeStatus(order, next)} className="rounded-full bg-brand-600 px-3 py-2 text-xs font-medium text-white">{LABELS[order.status] ?? next}</button>}
                        {isAdmin && order.status !== "cancelled" && <button onClick={() => void changeStatus(order, "cancelled")} className="rounded-full bg-rose-100 px-3 py-2 text-xs font-medium text-rose-700">Cancel</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl bg-white p-4 ring-1 ring-brand-100">
          <table className="w-full min-w-[50rem] text-sm">
            <thead className="text-left text-ink/50"><tr><th className="py-2">Order</th><th>Customer</th><th>Type</th><th>Status</th><th>Payment</th><th>Total</th><th>Action</th></tr></thead>
            <tbody>
              {filtered.map((order) => {
                const next = FLOW[FLOW.indexOf(order.status) + 1];
                return (
                  <tr key={order.id} className="border-t border-brand-100">
                    <td className="py-3"><button onClick={() => setSelected(order)} className="font-medium text-brand-700 underline">{order.orderNo}</button></td>
                    <td>{order.customerName}</td><td className="capitalize">{order.orderType.replace("_"," ")}</td>
                    <td><StatusBadge status={order.status} /></td><td><StatusBadge status={order.paymentStatus} /></td><td>{formatPrice(order.total)}</td>
                    <td><div className="flex gap-2">{next && <button onClick={() => void changeStatus(order, next)} className="rounded-full bg-brand-600 px-3 py-1.5 text-xs text-white">{LABELS[order.status] ?? next}</button>}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setSelected(null)}>
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-sm text-ink/50">{selected.orderNo}</p><h2 className="font-display text-2xl font-bold">{selected.customerName}</h2></div>
              <button onClick={() => setSelected(null)} aria-label="Close" className="rounded-full p-2 hover:bg-brand-50"><X size={20} /></button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <StatusBadge status={selected.status} /><StatusBadge status={selected.paymentStatus} />
              <a href={`tel:${selected.customerPhone}`} className="inline-flex items-center gap-1 rounded-full bg-cream px-3 py-1 text-xs font-medium"><Phone size={14} /> Call</a>
              <a href={`https://wa.me/${selected.customerPhone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-[#25D366]/15 px-3 py-1 text-xs font-medium text-[#1da851]"><MessageCircle size={14} /> WhatsApp</a>
              <button onClick={() => printTicket(selected)} className="inline-flex items-center gap-1 rounded-full bg-cream px-3 py-1 text-xs font-medium"><Printer size={14} /> Print ticket</button>
            </div>
            <div className="mt-5 space-y-2 text-sm">
              <p><span className="text-ink/50">Phone:</span> {selected.customerPhone}</p>
              <p><span className="text-ink/50">Address:</span> {selected.address || "—"}</p>
              <p><span className="text-ink/50">Notes:</span> {selected.notes || "—"}</p>
              <p><span className="text-ink/50">Type:</span> {selected.orderType} · <span className="text-ink/50">Payment:</span> {selected.paymentMethod}</p>
              <p><span className="text-ink/50">Total:</span> <span className="font-bold">{formatPrice(selected.total)}</span></p>
            </div>
            <div className="mt-5">
              <p className="mb-2 font-semibold">Items</p>
              {selected.items.map((item) => <div key={item.id} className="flex justify-between border-b border-brand-100 py-2 text-sm"><span>{item.name} × {item.quantity}</span><span>{formatPrice(item.price * item.quantity)}</span></div>)}
            </div>
            <div className="mt-5">
              <p className="mb-2 font-semibold">Status history</p>
              {selected.history.length === 0 && <p className="text-sm text-ink/45">No history yet.</p>}
              {selected.history.map((h) => <div key={h.id} className="flex justify-between py-1 text-xs text-ink/60"><span className="capitalize">{h.status.replaceAll("_"," ")} {h.notes ? `— ${h.notes}` : ""}</span><span>{formatDateTime(h.createdAt)}</span></div>)}
            </div>
            {isAdmin && (
              <div className="mt-6 space-y-2">
                <p className="font-semibold">Admin actions</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => void changePayment(selected, "paid")} className="rounded-full bg-green-100 px-4 py-2 text-sm text-green-800">Mark paid</button>
                  <button onClick={() => void changePayment(selected, "pending")} className="rounded-full bg-amber-100 px-4 py-2 text-sm text-amber-800">Mark pending</button>
                  {selected.status !== "cancelled" && <button onClick={() => void changeStatus(selected, "cancelled")} className="rounded-full bg-rose-100 px-4 py-2 text-sm text-rose-800">Cancel order</button>}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
