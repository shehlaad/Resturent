"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { cartSubtotal, useCartStore } from "@/store/cart";

export function CartDrawer() {
  const { lines, isOpen, close, remove, setQuantity } = useCartStore();
  const subtotal = cartSubtotal(lines);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            aria-hidden
          />
          <motion.aside
            role="dialog"
            aria-label="Shopping cart"
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
          >
            <div className="flex items-center justify-between border-b border-brand-100 pb-4">
              <h2 className="font-display text-2xl">Your bag</h2>
              <button onClick={close} aria-label="Close cart" className="rounded-full p-2 hover:bg-brand-50">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto py-4">
              {lines.length === 0 && <p className="text-sm text-ink/50">Your bag is empty. Add something delicious.</p>}
              {lines.map((line) => (
                <div key={line.menuItemId} className="flex gap-3 rounded-2xl bg-cream p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={line.image || "/images/hero-home.webp"} alt={line.name} className="size-16 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{line.name}</p>
                    <p className="text-sm text-ink/60">{formatPrice(line.price)}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button className="size-7 rounded-full border border-brand-100" onClick={() => setQuantity(line.menuItemId, line.quantity - 1)}>-</button>
                      <span className="w-6 text-center text-sm">{line.quantity}</span>
                      <button className="size-7 rounded-full border border-brand-100" onClick={() => setQuantity(line.menuItemId, line.quantity + 1)}>+</button>
                      <button className="ml-auto text-xs text-brand-600" onClick={() => remove(line.menuItemId)}>Remove</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-brand-100 pt-4">
              <div className="mb-4 flex justify-between font-semibold">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <Link
                href="/checkout"
                onClick={close}
                className="block rounded-full bg-brand-600 px-6 py-3 text-center font-medium text-white hover:bg-brand-700"
              >
                Checkout
              </Link>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
