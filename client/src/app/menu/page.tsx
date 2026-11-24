"use client";

import { useEffect, useMemo, useState } from "react";
import { getMenu } from "@/lib/data";
import type { Category, MenuItem } from "@/lib/types";
import { MenuCard } from "@/components/menu-card";

export default function MenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [vegOnly, setVegOnly] = useState(false);
  const [sort, setSort] = useState("popular");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMenu()
      .then(({ items: menuItems, categories: cats }) => {
        setItems(menuItems);
        setCategories(cats);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load menu"))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const term = search.toLowerCase().trim();
    const filtered = items.filter(
      (item) =>
        (!term || item.name.toLowerCase().includes(term) || item.description.toLowerCase().includes(term)) &&
        (category === "all" || item.categoryId === category) &&
        (!vegOnly || item.isVeg),
    );
    if (sort === "price-low") filtered.sort((a, b) => a.price - b.price);
    if (sort === "price-high") filtered.sort((a, b) => b.price - a.price);
    if (sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "popular") filtered.sort((a, b) => Number(b.featured) - Number(a.featured));
    return filtered;
  }, [items, search, category, vegOnly, sort]);

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Our menu</p>
        <h1 className="font-display text-4xl font-bold">Something for every craving</h1>
      </div>

      <div className="mb-8 grid gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-brand-100 md:grid-cols-4">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search dishes..."
          aria-label="Search dishes"
          className="rounded-xl border border-brand-100 px-4 py-2.5"
        />
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Category filter" className="rounded-xl border border-brand-100 px-4 py-2.5">
          <option value="all">All categories</option>
          {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort menu" className="rounded-xl border border-brand-100 px-4 py-2.5">
          <option value="popular">Popular first</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
          <option value="name">Name</option>
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-brand-100 px-4 py-2.5 text-sm">
          <input type="checkbox" checked={vegOnly} onChange={(event) => setVegOnly(event.target.checked)} />
          Vegetarian only
        </label>
      </div>

      {error && <p className="mb-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-3xl bg-brand-50" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => <MenuCard key={item.id} item={item} />)}
        </div>
      )}
      {!loading && visible.length === 0 && !error && (
        <p className="py-12 text-center text-ink/50">No dishes match your filters.</p>
      )}
    </main>
  );
}
