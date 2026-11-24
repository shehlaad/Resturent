"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getProfiles, setProfileRole } from "@/lib/data";
import type { AppProfile } from "@/lib/types";

export default function AdminStaffPage() {
  const [rows, setRows] = useState<AppProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => { try { setRows(await getProfiles()); } catch (e) { toast.error(e instanceof Error ? e.message : "Load failed"); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);

  async function changeRole(id: string, role: AppProfile["role"]) {
    try { await setProfileRole(id, role); toast.success("Role updated"); await load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed - check admin RLS/policy"); }
  }

  return (
    <main className="space-y-4">
      <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Staff</p><h1 className="font-display text-3xl font-bold">Role management</h1></div>
      <div className="rounded-3xl bg-white p-5 ring-1 ring-brand-100">
        <p className="mb-4 text-sm text-ink/60">Profiles are created by Supabase Auth. Create users in Supabase Auth, then assign roles here. RLS restricts this to admins.</p>
        {loading ? <div className="h-32 animate-pulse rounded-2xl bg-brand-50" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead className="text-left text-ink/50"><tr><th className="py-2">Name</th><th>Email</th><th>Role</th><th>Change</th></tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-t border-brand-100">
                    <td className="py-3 font-medium">{p.name}</td>
                    <td className="text-ink/60">{p.email}</td>
                    <td className="capitalize">{p.role}</td>
                    <td>
                      <select value={p.role} onChange={(e) => void changeRole(p.id, e.target.value as AppProfile["role"])} className="rounded-xl border border-brand-100 px-3 py-2">
                        <option value="customer">customer</option>
                        <option value="kitchen">kitchen</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
