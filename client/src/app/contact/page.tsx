"use client";

import { useState } from "react";
import { toast } from "sonner";
import { sendContactMessage } from "@/lib/data";

const initial = { name: "", email: "", phone: "", subject: "", message: "" };

export default function ContactPage() {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await sendContactMessage(form);
      setForm(initial);
      toast.success("Message sent. We’ll get back to you soon.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-2">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Contact</p>
        <h1 className="mt-2 font-display text-4xl font-bold">We’d love to hear from you</h1>
        <p className="mt-4 text-ink/65">Questions, feedback, or catering inquiries — send us a message and our team will respond.</p>
        <div className="mt-8 space-y-3 rounded-3xl bg-white p-6 ring-1 ring-brand-100 text-sm text-ink/70">
          <p><span className="font-semibold text-ink">Address:</span> Old Haji Camp Road, Peshawar, Pakistan</p>
          <p><span className="font-semibold text-ink">Email:</span> hello@aurelia.pk</p>
          <p><span className="font-semibold text-ink">Hours:</span> 12:00 PM – 11:00 PM daily</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-[2rem] bg-white p-7 shadow-sm ring-1 ring-brand-100">
        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Name" value={form.name} onChange={(e) => update("name", e.target.value)} required maxLength={100} />
          <input className="rounded-xl border border-brand-100 px-4 py-3" type="email" placeholder="Email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Phone (optional)" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
          <input className="rounded-xl border border-brand-100 px-4 py-3" placeholder="Subject (optional)" value={form.subject} onChange={(e) => update("subject", e.target.value)} maxLength={120} />
        </div>
        <textarea className="min-h-36 w-full rounded-xl border border-brand-100 px-4 py-3" placeholder="Your message" value={form.message} onChange={(e) => update("message", e.target.value)} required minLength={5} maxLength={2000} />
        <p className="text-xs text-ink/45">{form.message.length}/2000</p>
        <button disabled={busy} className="w-full rounded-full bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          {busy ? "Sending..." : "Send message"}
        </button>
      </form>
    </main>
  );
}
