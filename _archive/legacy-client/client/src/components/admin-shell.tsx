"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  LayoutDashboard, ShoppingBag, UtensilsCrossed, CalendarDays, Mail,
  TicketPercent, Users, Settings, LogOut, ChefHat,
} from "lucide-react";
import { useAuthStore } from "@/store/auth";

const navItems = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, roles: ["admin"] },
  { href: "/admin/live-orders", label: "Live Orders", icon: ChefHat, roles: ["admin", "kitchen"] },
  { href: "/admin/menu", label: "Menu Manager", icon: UtensilsCrossed, roles: ["admin"] },
  { href: "/admin/reservations", label: "Reservations", icon: CalendarDays, roles: ["admin"] },
  { href: "/admin/messages", label: "Messages", icon: Mail, roles: ["admin"] },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, roles: ["admin"] },
  { href: "/admin/reports", label: "Customers / Reports", icon: Users, roles: ["admin"] },
  { href: "/admin/settings", label: "Settings", icon: Settings, roles: ["admin"] },
  { href: "/admin/staff", label: "Staff", icon: ShoppingBag, roles: ["admin"] },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuthStore();

  const isLogin = pathname === "/admin/login";

  useEffect(() => {
    if (loading || isLogin) return;
    if (!user) {
      router.replace("/admin/login");
      return;
    }
    if (user.role === "customer") {
      router.replace("/");
      return;
    }
    if (user.role === "kitchen" && pathname !== "/admin/live-orders") {
      router.replace("/admin/live-orders");
    }
  }, [loading, user, isLogin, pathname, router]);

  if (isLogin) return <>{children}</>;

  if (loading) {
    return <main className="p-10 text-center text-ink/60">Loading dashboard…</main>;
  }

  if (!user) return null;
  if (user.role === "customer") return null;
  if (user.role === "kitchen" && pathname !== "/admin/live-orders") return null;

  const allowed = navItems.filter((item) => item.roles.includes(user.role));

  return (
    <div className="mx-auto grid max-w-[90rem] gap-6 px-4 py-6 lg:grid-cols-[15rem_1fr]">
      <aside className="h-fit rounded-3xl bg-white p-4 shadow-sm ring-1 ring-brand-100 lg:sticky lg:top-24">
        <p className="px-3 text-xs font-semibold uppercase tracking-[0.25em] text-gold-500">AURELIA</p>
        <p className="px-3 pb-4 font-display text-xl font-bold">Dashboard</p>
        <nav className="space-y-1">
          {allowed.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active ? "bg-brand-600 text-white" : "text-ink/70 hover:bg-brand-50"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 border-t border-brand-100 pt-4 px-3">
          <p className="text-sm font-medium">{user.name}</p>
          <p className="text-xs text-ink/50 capitalize">{user.role}</p>
          <button
            onClick={() => void signOut().then(() => router.replace("/admin/login"))}
            className="mt-3 inline-flex items-center gap-2 text-sm text-brand-600 hover:underline"
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
