"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/format";
import { useCartStore } from "@/store/cart";
import type { MenuItem } from "@/lib/types";

export function MenuCard({ item }: { item: MenuItem }) {
  const add = useCartStore((state) => state.add);

  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className="group overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-sm"
    >
      <Link href={`/menu/${item.id}`} className="block h-44 overflow-hidden bg-brand-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image || "/images/hero-home.webp"}
          alt={item.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
      </Link>
      <div className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold-500">{item.category?.name ?? "Dish"}</p>
            <h3 className="font-display text-lg font-semibold">{item.name}</h3>
          </div>
          <span className="rounded-full bg-cream px-2 py-1 text-xs text-ink/70">{item.isVeg ? "Veg" : "Non-veg"}</span>
        </div>
        <p className="line-clamp-2 text-sm text-ink/60">{item.description}</p>
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold text-brand-700">{formatPrice(item.price)}</p>
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              add(item);
              toast.success(`${item.name} added to cart`);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus size={16} /> Add
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
