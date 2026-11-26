"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { deleteMenuItem, getAdminCategories, getAdminMenuItems, saveCategory, saveMenuItem, uploadMenuImage } from "@/lib/data";
import { formatPrice, slugify } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";

const empty = { category_id: "", name: "", description: "", price: 0, image_url: "", is_available: true, is_veg: false, is_spicy: false, is_halal: false, is_featured: false, calories: 0, prep_time_min: 0, sort_order: 0 };

export default function AdminMenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");

  async function load() {
    try {
      const [i, c] = await Promise.all([getAdminMenuItems(), getAdminCategories()]);
      setItems(i); setCategories(c);
      if (!form.category_id && c[0]) setForm((f: any) => ({ ...f, category_id: c[0].id }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Load failed"); }
  }
  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => items.filter((i) => {
    const q = search.toLowerCase();
    if (q && !i.name.toLowerCase().includes(q)) return false;
    if (catFilter !== "all" && i.categoryId !== catFilter) return false;
    return true;
  }).sort((a,b) => a.name.localeCompare(b.name)), [items, search, catFilter]);

  function edit(item: MenuItem) {
    setEditingId(item.id);
    setPreview(item.image || "");
    setForm({ category_id: item.categoryId, name: item.name, description: item.description, price: item.price, image_url: item.image || "", is_available: item.isAvailable, is_veg: item.isVeg, is_spicy: item.tags.includes("spicy"), is_halal: item.tags.includes("halal"), is_featured: item.featured, calories: 0, prep_time_min: 0, sort_order: 0 });
  }

  async function onUpload(file?: File) {
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type)) { toast.error("Use JPEG, PNG or WebP"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be 5MB or smaller"); return; }
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const url = await uploadMenuImage(file);
      setForm((f: any) => ({ ...f, image_url: url }));
      toast.success("Image uploaded");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(false); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await saveMenuItem({ ...form, id: editingId ?? undefined, price: Number(form.price) });
      toast.success(editingId ? "Item updated" : "Item created");
      setForm({ ...empty, category_id: categories[0]?.id || "" }); setEditingId(null); setPreview("");
      await load();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!confirm("Delete this menu item?")) return;
    try { await deleteMenuItem(id); toast.success("Deleted"); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Delete failed"); }
  }

  async function quickToggle(item: MenuItem, key: "isAvailable" | "featured") {
    try {
      await saveMenuItem({ id: item.id, category_id: item.categoryId, name: item.name, description: item.description, price: item.price, image_url: item.image || "", is_available: key === "isAvailable" ? !item.isAvailable : item.isAvailable, is_featured: key === "featured" ? !item.featured : item.featured, is_veg: item.isVeg, is_spicy: item.tags.includes("spicy"), is_halal: item.tags.includes("halal") });
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Update failed"); }
  }

  return (
    <main className="space-y-6">
      <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Menu Manager</p><h1 className="font-display text-3xl font-bold">Categories & items</h1></div>
      <div className="grid gap-6 xl:grid-cols-[24rem_1fr]">
        <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-brand-100">
          <h2 className="font-semibold">{editingId ? "Edit item" : "Add item"}</h2>
          <select className="w-full rounded-xl border border-brand-100 px-3 py-2" value={form.category_id} onChange={(e)=>setForm({...form, category_id:e.target.value})} required>
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" placeholder="Name" value={form.name} onChange={(e)=>setForm({...form, name:e.target.value, slug: slugify(e.target.value)})} required />
          <textarea className="w-full rounded-xl border border-brand-100 px-3 py-2" placeholder="Description" value={form.description} onChange={(e)=>setForm({...form, description:e.target.value})} />
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" type="number" min="0" step="0.01" placeholder="Price" value={form.price} onChange={(e)=>setForm({...form, price:e.target.value})} required />
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" placeholder="Image URL" value={form.image_url} onChange={(e)=>{setForm({...form, image_url:e.target.value}); setPreview(e.target.value);}} />
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e)=>void onUpload(e.target.files?.[0])} className="w-full text-sm" />
          {preview && <img src={preview} alt="Preview" className="h-36 w-full rounded-xl object-cover" />}
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[["is_available","Available"],["is_veg","Veg"],["is_spicy","Spicy"],["is_halal","Halal"],["is_featured","Featured"]].map(([k,l]) => (
              <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={!!form[k]} onChange={(e)=>setForm({...form, [k]:e.target.checked})} />{l}</label>
            ))}
          </div>
          <div className="flex gap-2">
            <button disabled={busy} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-60">{busy?"Saving...":editingId?"Update":"Create"}</button>
            {editingId && <button type="button" onClick={()=>{setEditingId(null); setForm({...empty, category_id: categories[0]?.id||""}); setPreview("");}} className="rounded-full bg-cream px-5 py-2 text-sm">Cancel</button>}
          </div>
        </form>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input className="rounded-xl border border-brand-100 px-3 py-2 text-sm" placeholder="Search items" value={search} onChange={(e)=>setSearch(e.target.value)} />
            <select className="rounded-xl border border-brand-100 px-3 py-2 text-sm" value={catFilter} onChange={(e)=>setCatFilter(e.target.value)}><option value="all">All categories</option>{categories.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </div>
          <div className="overflow-x-auto rounded-3xl bg-white p-4 ring-1 ring-brand-100">
            <table className="w-full min-w-[45rem] text-sm"><thead className="text-left text-ink/50"><tr><th className="py-2">Item</th><th>Category</th><th>Price</th><th>Flags</th><th>Actions</th></tr></thead><tbody>
              {visible.map((item) => (
                <tr key={item.id} className="border-t border-brand-100">
                  <td className="py-3"><div className="flex items-center gap-3"><img src={item.image || "/images/hero-home.webp"} alt="" className="size-12 rounded-xl object-cover" /><div><div className="font-medium">{item.name}</div><div className="text-xs text-ink/45">{item.isAvailable ? "Available" : "Unavailable"}</div></div></div></td>
                  <td>{item.category?.name ?? "—"}</td><td>{formatPrice(item.price)}</td>
                  <td><div className="flex flex-wrap gap-1">{item.featured && <span className="rounded-full bg-gold-400/20 px-2 py-0.5 text-xs">Featured</span>}{item.isVeg && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs">Veg</span>}</div></td>
                  <td><div className="flex flex-wrap gap-2"><button onClick={()=>edit(item)} className="text-brand-700 underline">Edit</button><button onClick={()=>void quickToggle(item,"isAvailable")} className="text-ink/60 underline">{item.isAvailable?"Disable":"Enable"}</button><button onClick={()=>void quickToggle(item,"featured")} className="text-ink/60 underline">{item.featured?"Unfeature":"Feature"}</button><button onClick={()=>void remove(item.id)} className="text-rose-600 underline">Delete</button></div></td>
                </tr>
              ))}
            </tbody></table>
            {visible.length === 0 && <p className="py-8 text-center text-ink/45">No items found.</p>}
          </div>
        </div>
      </div>
    </main>
  );
}
