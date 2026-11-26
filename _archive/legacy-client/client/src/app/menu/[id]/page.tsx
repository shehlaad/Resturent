"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { getMenuItem } from "@/lib/data";
import { formatPrice } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { useCartStore } from "@/store/cart";

export default function DishPage() {
  const params = useParams();
  const id = String(params.id);
  const [item, setItem] = useState<MenuItem | null>(null);
  const [error, setError] = useState("");
  const add = useCartStore((state) => state.add);

  useEffect(() => {
    getMenuItem(id)
      .then((data) => {
        if (!data) setError("Dish not found.");
        setItem(data);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Dish not found."));
  }, [id]);

  if (error) return <main className="p-20 text-center text-ink/60">{error}</main>;
  if (!item) return <main className="p-20 text-center text-ink/60">Loading dish…</main>;

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-2">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="overflow-hidden rounded-[2rem] bg-brand-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.image || "/images/hero-home.webp"} alt={item.name} className="h-full min-h-80 w-full object-cover" />
      </motion.div>
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        <Link href="/menu" className="text-sm text-brand-600 hover:underline">← Back to menu</Link>
        <p className="mt-4 text-sm uppercase tracking-[0.25em] text-gold-500">{item.category?.name ?? "Dish"}</p>
        <h1 className="mt-2 font-display text-4xl font-bold">{item.name}</h1>
        <p className="mt-4 text-ink/65">{item.description}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-brand-100">{item.isVeg ? "Vegetarian" : "Non-veg"}</span>
          {item.featured && <span className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-brand-100">Featured</span>}
        </div>
        <p className="mt-8 font-display text-4xl font-bold text-brand-700">{formatPrice(item.price)}</p>
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            add(item);
            toast.success("Added to cart");
          }}
          className="mt-6 rounded-full bg-brand-600 px-8 py-3 font-medium text-white hover:bg-brand-700"
        >
          Add to cart
        </motion.button>
      </motion.div>
    </main>
  );
}
