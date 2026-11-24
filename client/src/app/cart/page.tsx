"use client";

import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { cartSubtotal, useCartStore } from "@/store/cart";

export default function CartPage() {
  const { lines, setQuantity, remove } = useCartStore();
  const subtotal = cartSubtotal(lines);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-display text-4xl font-bold">Your cart</h1>
      {lines.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-white p-12 text-center ring-1 ring-brand-100">
          <p className="text-ink/60">Nothing here yet.</p>
          <Link href="/menu" className="mt-4 inline-block rounded-full bg-brand-600 px-6 py-3 text-white">Browse the menu</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            {lines.map((line) => (
              <div key={line.menuItemId} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-brand-100">
                <div className="flex-1">
                  <p className="font-semibold">{line.name}</p>
                  <p className="text-sm text-ink/60">{formatPrice(line.price)} each</p>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" onClick={() => setQuantity(line.menuItemId, line.quantity - 1)} className="size-7 rounded-full border border-brand-100">−</button>
                    <span>{line.quantity}</span>
                    <button type="button" onClick={() => setQuantity(line.menuItemId, line.quantity + 1)} className="size-7 rounded-full border border-brand-100">+</button>
                  </div>
                </div>
                <span className="font-semibold">{formatPrice(line.price * line.quantity)}</span>
                <button type="button" onClick={() => remove(line.menuItemId)} className="text-sm text-brand-600 underline">Remove</button>
              </div>
            ))}
          </div>
          <aside className="h-fit rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-100">
            <p className="text-lg font-semibold">Subtotal</p>
            <p className="mt-2 text-3xl font-bold text-brand-600">{formatPrice(subtotal)}</p>
            <p className="mt-2 text-xs text-ink/50">Taxes, delivery and coupons are applied at checkout.</p>
            <Link href="/checkout" className="mt-6 block rounded-full bg-brand-600 py-3 text-center font-semibold text-white">Checkout</Link>
          </aside>
        </div>
      )}
    </main>
  );
}
