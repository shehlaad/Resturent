"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import { cartCount, useCartStore } from "@/store/cart";
import { useAuthStore } from "@/store/auth";

const links = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/reserve", label: "Reservations" },
  { href: "/track", label: "Track Order" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const lines = useCartStore((state) => state.lines);
  const openCart = useCartStore((state) => state.open);
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const count = cartCount(lines);

  const dashboardHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "kitchen"
        ? "/admin/live-orders"
        : null;

  return (
    <header className="sticky top-0 z-40 border-b border-brand-100 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-wide">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-white">A</span>
          AURELIA
        </Link>

        <nav className="order-3 flex w-full flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-ink/70 md:order-none md:w-auto md:flex-1 md:justify-center">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="transition hover:text-brand-600">
              {link.label}
            </Link>
          ))}
          {dashboardHref && (
            <Link href={dashboardHref} className="text-brand-700">
              {user?.role === "kitchen" ? "Kitchen" : "Admin"}
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <button onClick={() => void signOut()} className="text-sm text-ink/60 hover:text-brand-600">
              Sign out
            </button>
          ) : (
            <Link href="/admin/login" className="text-sm text-ink/60 hover:text-brand-600">
              Staff login
            </Link>
          )}
          <button
            onClick={openCart}
            className="relative grid size-11 place-items-center rounded-full bg-white shadow-sm ring-1 ring-brand-100"
            aria-label="Open cart"
          >
            <ShoppingBag size={20} className="text-brand-700" />
            <AnimatePresence>
              {count > 0 && (
                <motion.span
                  key={count}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-brand-600 text-[11px] font-bold text-white"
                >
                  {count}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>
    </header>
  );
}
