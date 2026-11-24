"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createReservation } from "@/lib/data";
import { karachiToday } from "@/lib/format";
import type { Reservation } from "@/lib/types";

const initial = {
  name: "",
  email: "",
  phone: "",
  date: "",
  time: "19:00",
  guests: "2",
  notes: "",
};

export default function ReservePage() {
  const [form, setForm] = useState(initial);
  const [done, setDone] = useState<Reservation | null>(null);
  const [busy, setBusy] = useState(false);

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const reservation = await createReservation({
        ...form,
        guests: Number(form.guests),
      });
      setDone(reservation);
      setForm(initial);
      toast.success("Reservation request received");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save reservation");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-2">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Reservations</p>
        <h1 className="mt-2 font-display text-4xl font-bold">Save your table</h1>
        <p className="mt-4 text-ink/65">Tell us when you&apos;re coming and we&apos;ll have everything ready. Requests are confirmed by our team.</p>
        {done && (
          <div className="mt-6 rounded-3xl bg-green-50 p-5 text-green-800 ring-1 ring-green-200">
            <p className="font-semibold">Request received for {done.name}</p>
            <p className="text-sm">{done.date} at {done.time} · {done.guests} guests · Status: {done.status}</p>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-[2rem] bg-white p-7 shadow-sm ring-1 ring-brand-100">
        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Name" value={form.name} onChange={(e) => update("name", e.target.value)} required maxLength={100} />
          <input className="rounded-xl border border-brand-100 px-4 py-3" type="email" placeholder="Email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} required />
          <input className="rounded-xl border border-brand-100 px-4 py-3" type="number" min={1} max={20} value={form.guests} onChange={(e) => update("guests", e.target.value)} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" type="date" min={karachiToday()} value={form.date} onChange={(e) => update("date", e.target.value)} required />
          <input className="rounded-xl border border-brand-100 px-4 py-3" type="time" value={form.time} onChange={(e) => update("time", e.target.value)} required />
        </div>
        <textarea className="min-h-24 w-full rounded-xl border border-brand-100 px-4 py-3" placeholder="Notes (optional)" value={form.notes} onChange={(e) => update("notes", e.target.value)} maxLength={500} />
        <button disabled={busy} className="w-full rounded-full bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          {busy ? "Sending..." : "Request reservation"}
        </button>
      </form>
    </main>
  );
}
