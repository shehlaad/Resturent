"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { deleteCoupon, getAdminCoupons, saveCoupon } from "@/lib/data";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { AdminCoupon } from "@/lib/types";

const empty = { code: "", description: "", type: "fixed" as "fixed"|"percent", value: 0, minOrder: 0, usageLimit: null as number|null, usedCount: 0, expiresAt: "", active: true };

export default function AdminCouponsPage() {
  const [rows, setRows] = useState<AdminCoupon[]>([]);
  const [form, setForm] = useState<any>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const load = async () => { try { setRows(await getAdminCoupons()); } catch (e) { toast.error(e instanceof Error ? e.message : "Load failed"); } };
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveCoupon({ ...form, id: editingId ?? undefined, value: Number(form.value), minOrder: Number(form.minOrder), usageLimit: form.usageLimit === "" || form.usageLimit === null ? null : Number(form.usageLimit), expiresAt: form.expiresAt || null });
      toast.success(editingId ? "Coupon updated" : "Coupon created");
      setForm(empty); setEditingId(null); await load();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Save failed"); }
  }
  async function remove(id: string) { if (!confirm("Delete coupon?")) return; try { await deleteCoupon(id); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } }

  return (
    <main className="space-y-6">
      <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Coupons</p><h1 className="font-display text-3xl font-bold">Discount codes</h1></div>
      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-brand-100">
          <h2 className="font-semibold">{editingId ? "Edit coupon" : "Add coupon"}</h2>
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" placeholder="Code" value={form.code} onChange={(e)=>setForm({...form, code:e.target.value.toUpperCase()})} required />
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" placeholder="Description" value={form.description} onChange={(e)=>setForm({...form, description:e.target.value})} />
          <div className="grid grid-cols-2 gap-2">
            <select className="rounded-xl border border-brand-100 px-3 py-2" value={form.type} onChange={(e)=>setForm({...form, type:e.target.value})}><option value="fixed">Fixed</option><option value="percent">Percent</option></select>
            <input className="rounded-xl border border-brand-100 px-3 py-2" type="number" min="0" step="0.01" value={form.value} onChange={(e)=>setForm({...form, value:e.target.value})} placeholder="Value" />
          </div>
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" type="number" min="0" step="0.01" value={form.minOrder} onChange={(e)=>setForm({...form, minOrder:e.target.value})} placeholder="Min order" />
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" type="number" min="0" value={form.usageLimit ?? ""} onChange={(e)=>setForm({...form, usageLimit:e.target.value})} placeholder="Usage limit (blank=unlimited)" />
          <input className="w-full rounded-xl border border-brand-100 px-3 py-2" type="datetime-local" value={form.expiresAt ? String(form.expiresAt).slice(0,16) : ""} onChange={(e)=>setForm({...form, expiresAt:e.target.value})} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.active} onChange={(e)=>setForm({...form, active:e.target.checked})} />Active</label>
          <div className="flex gap-2"><button className="rounded-full bg-brand-600 px-5 py-2 text-sm text-white">{editingId?"Update":"Create"}</button>{editingId && <button type="button" onClick={()=>{setEditingId(null); setForm(empty);}} className="rounded-full bg-cream px-5 py-2 text-sm">Cancel</button>}</div>
        </form>
        <div className="overflow-x-auto rounded-3xl bg-white p-4 ring-1 ring-brand-100">
          <table className="w-full min-w-[40rem] text-sm"><thead className="text-left text-ink/50"><tr><th className="py-2">Code</th><th>Value</th><th>Usage</th><th>Expires</th><th>Active</th><th></th></tr></thead><tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-brand-100">
                <td className="py-3"><div className="font-medium">{c.code}</div><div className="text-xs text-ink/45">{c.description}</div></td>
                <td>{c.type === "percent" ? `${c.value}%` : formatPrice(c.value)}</td>
                <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</td>
                <td className="text-xs text-ink/55">{c.expiresAt ? formatDateTime(c.expiresAt) : "—"}</td>
                <td>{c.active ? "Yes" : "No"}</td>
                <td><div className="flex gap-2"><button onClick={()=>{setEditingId(c.id); setForm({ ...c, expiresAt: c.expiresAt ?? "" });}} className="text-brand-700 underline">Edit</button><button onClick={()=>void remove(c.id)} className="text-rose-600 underline">Delete</button></div></td>
              </tr>
            ))}
          </tbody></table>
          {rows.length === 0 && <p className="py-8 text-center text-ink/45">No coupons.</p>}
        </div>
      </div>
    </main>
  );
}
