"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getCustomers } from "@/lib/data";
import { formatPrice } from "@/lib/format";

interface CustomerRow { email: string; name: string; orders: number; revenue: number; }

function downloadCsv(rows: CustomerRow[]) {
  const header = ["Name","Email","Orders","Revenue"];
  const body = rows.map((r) => [r.name, r.email, r.orders, r.revenue].map((v) => `"${String(v).replaceAll('"','""')}"`).join(","));
  const csv = [header.join(","), ...body].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "aurelia-customers-report.csv"; a.click();
  URL.revokeObjectURL(url);
}

export default function AdminReportsPage() {
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCustomers().then(setRows).catch((e) => toast.error(e instanceof Error ? e.message : "Load failed")).finally(() => setLoading(false));
  }, []);

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">Reports</p><h1 className="font-display text-3xl font-bold">Customers & revenue</h1></div>
        <button onClick={() => downloadCsv(rows)} disabled={rows.length===0} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50">Export CSV</button>
      </div>
      <div className="overflow-x-auto rounded-3xl bg-white p-4 ring-1 ring-brand-100">
        {loading ? <div className="h-32 animate-pulse rounded-2xl bg-brand-50" /> : (
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="text-left text-ink/50"><tr><th className="py-2">Customer</th><th>Email/Phone</th><th>Orders</th><th>Revenue</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} className="border-t border-brand-100">
                  <td className="py-3 font-medium">{r.name}</td><td className="text-ink/60">{r.email}</td><td>{r.orders}</td><td>{formatPrice(r.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && rows.length === 0 && <p className="py-8 text-center text-ink/45">No customer data yet.</p>}
      </div>
    </main>
  );
}
