"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { deleteReservation, getAdminReservations, updateReservationStatus } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import type { AdminReservation } from "@/lib/types";

export default function AdminReservationsPage() {
  const [rows, setRows] = useState<AdminReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => { try { setRows(await getAdminReservations()); } catch (e) { toast.error(e instanceof Error ? e.message : "Load failed"); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);

  async function setStatus(id: string, status: string) {
    try { await updateReservationStatus(id, status); toast.success("Updated"); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }
  async function remove(id: string) {
    if (!confirm("Delete reservation?")) return;
    try { await deleteReservation(id); toast.success("Deleted"); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }

  return (
    <main className="space-y-4">
      <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Reservations</p><h1 className="font-display text-3xl font-bold">Table requests</h1></div>
      <div className="overflow-x-auto rounded-3xl bg-white p-4 ring-1 ring-brand-100">
        {loading ? <div className="h-40 animate-pulse rounded-2xl bg-brand-50" /> : (
          <table className="w-full min-w-[55rem] text-sm">
            <thead className="text-left text-ink/50"><tr><th className="py-2">Guest</th><th>Date/Time</th><th>Guests</th><th>Status</th><th>Notes</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-brand-100 align-top">
                  <td className="py-3"><div className="font-medium">{r.name}</div><div className="text-xs text-ink/50">{r.email}</div><div className="text-xs text-ink/50">{r.phone}</div></td>
                  <td>{r.reservationDate} {r.reservationTime}</td><td>{r.guests}</td><td><StatusBadge status={r.status} /></td>
                  <td className="max-w-xs text-ink/60">{r.notes || "—"}</td>
                  <td><div className="flex flex-wrap gap-2">{["confirmed","cancelled","completed"].map((s) => <button key={s} onClick={() => void setStatus(r.id, s)} className="rounded-full bg-cream px-3 py-1 text-xs capitalize">{s}</button>)}<button onClick={() => void remove(r.id)} className="rounded-full bg-rose-100 px-3 py-1 text-xs text-rose-700">Delete</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && rows.length === 0 && <p className="py-8 text-center text-ink/45">No reservations.</p>}
      </div>
    </main>
  );
}
