"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { deleteMessage, getAdminMessages, markMessageRead } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import type { AdminMessage } from "@/lib/types";

export default function AdminMessagesPage() {
  const [rows, setRows] = useState<AdminMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => { try { setRows(await getAdminMessages()); } catch (e) { toast.error(e instanceof Error ? e.message : "Load failed"); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);

  async function toggle(msg: AdminMessage) { try { await markMessageRead(msg.id, !msg.isRead); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } }
  async function remove(id: string) { if (!confirm("Delete message?")) return; try { await deleteMessage(id); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } }

  return (
    <main className="space-y-4">
      <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Messages</p><h1 className="font-display text-3xl font-bold">Contact inbox</h1></div>
      <div className="space-y-3">
        {loading && <div className="h-32 animate-pulse rounded-3xl bg-white" />}
        {!loading && rows.length === 0 && <div className="rounded-3xl bg-white p-8 text-center text-ink/45 ring-1 ring-brand-100">No messages.</div>}
        {rows.map((m) => (
          <article key={m.id} className={`rounded-3xl p-5 ring-1 ${m.isRead ? "bg-white ring-brand-100" : "bg-brand-50 ring-brand-200"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{m.name} {m.subject ? <span className="font-normal text-ink/55">— {m.subject}</span> : null}</p>
                <p className="text-xs text-ink/50">{m.email} {m.phone ? `· ${m.phone}` : ""} · {formatDateTime(m.createdAt)}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => void toggle(m)} className="rounded-full bg-cream px-3 py-1 text-xs">{m.isRead ? "Mark unread" : "Mark read"}</button>
                <button onClick={() => void remove(m.id)} className="rounded-full bg-rose-100 px-3 py-1 text-xs text-rose-700">Delete</button>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm text-ink/70">{m.message}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
