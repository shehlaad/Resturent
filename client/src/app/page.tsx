"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { formatPrice } from "@/lib/format";
import { getApprovedReviews, getMenu, getSiteSettings } from "@/lib/data";
import type { MenuItem } from "@/lib/types";
import { MenuCard } from "@/components/menu-card";

interface ReviewRow {
  id: string;
  rating: number;
  comment: string;
  customer_name: string;
}

export default function HomePage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    void getMenu().then(({ items: all }) => setItems(all.filter((i) => i.featured).slice(0, 3))).catch(() => undefined);
    void getApprovedReviews().then(setReviews).catch(() => undefined);
    void getSiteSettings().then((s) => setOpen(s.restaurant_open !== false)).catch(() => undefined);
  }, []);

  return (
    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-gold-500">
            {open ? "Open for orders" : "Currently closed"}
          </p>
          <h1 className="mt-4 font-display text-5xl leading-tight font-bold sm:text-6xl">
            Fine flavour, <span className="text-brand-600">crafted with care</span>.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink/65">
            AURELIA brings seasonal Pakistani and continental cuisine to your table. Order online, reserve a seat, or track your delivery live.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/menu" className="rounded-full bg-brand-600 px-7 py-3 font-medium text-white hover:bg-brand-700">
              Explore menu
            </Link>
            <Link href="/reserve" className="rounded-full border border-brand-200 px-7 py-3 font-medium text-brand-700 hover:bg-brand-50">
              Book a table
            </Link>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="overflow-hidden rounded-[2rem] shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-home.webp"
            alt="AURELIA signature dish"
            className="h-[28rem] w-full object-cover"
          />
        </motion.div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-12">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Featured</p>
            <h2 className="font-display text-3xl font-bold">Loved by our guests</h2>
          </div>
          <Link href="/menu" className="text-sm font-medium text-brand-600 hover:underline">View full menu →</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <MenuCard key={item.id} item={item} />)}
        </div>
        {items.length === 0 && (
          <div className="rounded-3xl border border-brand-100 bg-white p-8 text-center text-ink/60">
            Featured dishes will appear here once your Supabase menu is connected.
          </div>
        )}
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-6 py-12 md:grid-cols-3">
        {reviews.length > 0 ? reviews.slice(0, 3).map((review) => (
          <blockquote key={review.id} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-100">
            <p className="text-gold-500">{"★".repeat(review.rating)}</p>
            <p className="mt-3 text-sm text-ink/70">“{review.comment}”</p>
            <footer className="mt-4 text-sm font-semibold">{review.customer_name}</footer>
          </blockquote>
        )) : (
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-brand-100 md:col-span-3">
            <p className="font-display text-2xl font-bold">Track your order in real time</p>
            <p className="mt-2 text-ink/60">Place an order and use your order number and phone on the Track Order page.</p>
            <Link href="/track" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-sm font-medium text-white">Track order</Link>
          </div>
        )}
      </section>
    </main>
  );
}
