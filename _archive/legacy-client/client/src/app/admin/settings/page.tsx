"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getAdminSettings, updateSetting } from "@/lib/data";

const keys = ["restaurant_name","whatsapp_number","currency","restaurant_open","free_delivery_over","delivery_fee","tax_percent","opening_hours","restaurant_address","restaurant_email"] as const;

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    getAdminSettings().then((s) => setSettings(s as any)).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  async function save(key: string) {
    setSaving(key);
    try {
      let value = settings[key];
      if (["free_delivery_over","delivery_fee","tax_percent"].includes(key)) value = Number(value);
      if (key === "restaurant_open") value = Boolean(value);
      if (key === "opening_hours" && typeof value === "string") value = JSON.parse(value);
      await updateSetting(key, value);
      toast.success(`${key} saved`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Save failed"); }
    finally { setSaving(null); }
  }

  if (loading) return <div className="h-40 animate-pulse rounded-3xl bg-white" />;

  return (
    <main className="space-y-4">
      <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Settings</p><h1 className="font-display text-3xl font-bold">Site settings</h1></div>
      <div className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-brand-100">
        {keys.map((key) => (
          <div key={key} className="grid gap-2 border-b border-brand-100 pb-3 sm:grid-cols-[14rem_1fr_auto] sm:items-center">
            <label className="text-sm font-medium">{key}</label>
            {key === "restaurant_open" ? (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(settings[key])} onChange={(e)=>setSettings({...settings,[key]:e.target.checked})} /> Open for orders</label>
            ) : key === "opening_hours" ? (
              <textarea className="rounded-xl border border-brand-100 px-3 py-2 text-sm font-mono" rows={4} value={typeof settings[key] === "string" ? settings[key] : JSON.stringify(settings[key] ?? {}, null, 2)} onChange={(e)=>setSettings({...settings,[key]:e.target.value})} />
            ) : (
              <input className="rounded-xl border border-brand-100 px-3 py-2 text-sm" value={settings[key] ?? ""} onChange={(e)=>setSettings({...settings,[key]:e.target.value})} />
            )}
            <button onClick={() => void save(key)} disabled={saving===key} className="rounded-full bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-60">{saving===key?"Saving":"Save"}</button>
          </div>
        ))}
      </div>
    </main>
  );
}
