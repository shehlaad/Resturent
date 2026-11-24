"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { trackGuestOrder } from "@/lib/data";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { TrackedOrder } from "@/lib/types";

function TrackForm() {
  const params = useSearchParams();
  const [orderNo, setOrderNo] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrackedOrder | null>(null);

  useEffect(() => {
    const o = params.get("order") ?? "";
    const p = params.get("phone") ?? "";
    if (o) setOrderNo(o);
    if (p) setPhone(p);
    if (o && p) {
      setBusy(true);
      trackGuestOrder(o, p).then(setResult).catch(() => undefined).finally(() => setBusy(false));
    }
  }, [params]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await trackGuestOrder(orderNo, phone);
      setResult(data);
      if (!data.found) toast.error("No order found for that number and phone.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not track order");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Order tracking</p>
        <h1 className="mt-2 font-display text-4xl font-bold">Track your AURELIA order</h1>
        <p className="mt-3 text-ink/60">Enter the order number and phone number used at checkout.</p>
      </div>

      <form onSubmit={submit} className="mx-auto grid max-w-2xl gap-3 rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-brand-100 sm:grid-cols-[1fr_1fr_auto]">
        <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Order number (e.g. AUR-...)" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} required />
        <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <button disabled={busy} className="rounded-xl bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          {busy ? "Checking..." : "Track"}
        </button>
      </form>

      {result?.found && (
        <section className="mx-auto mt-8 max-w-2xl rounded-[2rem] bg-white p-7 shadow-sm ring-1 ring-brand-100">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-ink/50">Order number</p>
              <p className="font-display text-2xl font-bold">{result.order_no}</p>
              <p className="text-sm text-ink/55">{formatDateTime(result.created_at)}</p>
            </div>
            <StatusBadge status={String(result.status ?? "pending")} />
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Total</p><p className="text-lg font-bold">{formatPrice(result.total ?? 0)}</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Payment</p><p className="text-lg font-bold capitalize">{String(result.payment_status ?? "pending")}</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Customer</p><p className="text-lg font-bold">{result.customer_name || "Guest"}</p></div>
          </div>

          <div className="mt-6">
            <p className="mb-3 font-semibold">Items</p>
            <div className="space-y-2">
              {(result.items ?? []).map((item, idx) => (
                <div key={`${item.name}-${idx}`} className="flex justify-between rounded-xl border border-brand-100 px-4 py-3 text-sm">
                  <span>{item.name} × {item.quantity}</span>
                  <span className="font-medium">{formatPrice(item.line_total)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default function TrackPage() {
  return <Suspense fallback={<main className="p-12 text-center text-ink/60">Loading…</main>}><TrackForm /></Suspense>;
}
