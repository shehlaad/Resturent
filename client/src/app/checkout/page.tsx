"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createGuestOrder, getSiteSettings } from "@/lib/data";
import { formatPrice } from "@/lib/format";
import type { OrderReceipt } from "@/lib/types";
import { cartSubtotal, useCartStore } from "@/store/cart";

type OrderType = "delivery" | "takeaway" | "dine_in";
type PaymentMethod = "cash" | "card" | "whatsapp";

export default function CheckoutPage() {
  const { lines, clear } = useCartStore();
  const [type, setType] = useState<OrderType>("delivery");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState("923001234567");

  const subtotal = cartSubtotal(lines);

  useEffect(() => {
    void getSiteSettings()
      .then((s) => {
        const raw = String(s.whatsapp_number ?? "").replace(/[^0-9]/g, "");
        if (raw) setWhatsappNumber(raw);
      })
      .catch(() => undefined);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lines.length === 0) {
      toast.error("Your bag is empty.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await createGuestOrder({
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        customer_email: email.trim(),
        address: address.trim(),
        notes: notes.trim(),
        order_type: type,
        payment_method: paymentMethod,
        coupon_code: couponCode.trim(),
        items: lines.map((line) => ({ menu_item_id: line.menuItemId, quantity: line.quantity })),
      });
      setReceipt(result);
      clear();
      toast.success(`Order placed: ${result.order_no}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    const summary = [
      `*AURELIA Order ${receipt.order_no}*`,
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Type: ${type}`,
      `Total: ${formatPrice(receipt.total)}`,
      `Payment: ${paymentMethod}`,
    ].join("\n");
    const wa = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(summary)}`;

    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-[2rem] bg-white p-8 text-center shadow-sm ring-1 ring-brand-100">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Order confirmed</p>
          <h1 className="mt-3 font-display text-4xl font-bold">Thank you, {name.split(" ")[0] || "guest"}!</h1>
          <p className="mt-3 text-ink/60">Your order has been placed successfully.</p>

          <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Order number</p><p className="font-bold">{receipt.order_no}</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Status</p><p className="font-bold capitalize">{receipt.status}</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Subtotal</p><p className="font-bold">{formatPrice(receipt.subtotal)}</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink/50">Total</p><p className="font-bold text-brand-700">{formatPrice(receipt.total)}</p></div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/track?order=${encodeURIComponent(receipt.order_no)}&phone=${encodeURIComponent(phone)}`} className="rounded-full bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700">
              Track order
            </Link>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#25D366] px-6 py-3 font-medium text-[#1da851] hover:bg-[#25D366]/10">
              Send on WhatsApp
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[1fr_24rem]">
      <form onSubmit={submit} className="space-y-5 rounded-[2rem] bg-white p-7 shadow-sm ring-1 ring-brand-100">
        <h1 className="font-display text-3xl font-bold">Checkout</h1>

        <div className="flex flex-wrap gap-2">
          {(["delivery", "takeaway", "dine_in"] as OrderType[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setType(value)}
              className={`rounded-full px-4 py-2 text-sm capitalize ${type === value ? "bg-brand-600 text-white" : "bg-cream text-ink/70"}`}
            >
              {value.replace("_", " ")}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <input className="w-full rounded-xl border border-brand-100 px-4 py-3" type="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        {type === "delivery" && (
          <input className="w-full rounded-xl border border-brand-100 px-4 py-3" placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} required />
        )}
        <textarea className="min-h-24 w-full rounded-xl border border-brand-100 px-4 py-3" placeholder="Notes for the kitchen (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />

        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Coupon code (optional)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} />
          <select className="rounded-xl border border-brand-100 px-4 py-3" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </div>

        <button
          disabled={submitting || lines.length === 0}
          className="w-full rounded-full bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting ? "Placing order..." : "Place order"}
        </button>
        <p className="text-xs text-ink/45">Prices, discounts, delivery fee, and tax are calculated securely by Supabase — the browser never sends prices.</p>
      </form>

      <aside className="h-fit rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-brand-100">
        <h2 className="font-display text-2xl">Order summary</h2>
        <div className="mt-4 space-y-3">
          {lines.map((line) => (
            <div key={line.menuItemId} className="flex justify-between gap-4 text-sm">
              <span className="text-ink/70">{line.name} × {line.quantity}</span>
              <span>{formatPrice(line.price * line.quantity)}</span>
            </div>
          ))}
          {lines.length === 0 && <p className="text-sm text-ink/50">Your bag is empty. <Link href="/menu" className="text-brand-600 underline">Browse menu</Link></p>}
        </div>
        <div className="mt-5 border-t border-brand-100 pt-4 text-sm">
          <div className="flex justify-between"><span className="text-ink/60">Subtotal (estimated)</span><span>{formatPrice(subtotal)}</span></div>
          <p className="mt-2 text-xs text-ink/45">Delivery fee, tax, and coupon discount are confirmed by the server when you place the order.</p>
        </div>
      </aside>
    </main>
  );
}
