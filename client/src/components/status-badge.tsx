import { titleCase } from "@/lib/format";

const tones: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-sky-100 text-sky-800",
  preparing: "bg-violet-100 text-violet-800",
  ready: "bg-emerald-100 text-emerald-800",
  out_for_delivery: "bg-indigo-100 text-indigo-800",
  delivered: "bg-green-100 text-green-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-rose-100 text-rose-800",
  paid: "bg-green-100 text-green-800",
  failed: "bg-rose-100 text-rose-800",
  refunded: "bg-slate-100 text-slate-700",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tones[key] ?? "bg-stone-100 text-stone-700"}`}>
      {titleCase(key)}
    </span>
  );
}
