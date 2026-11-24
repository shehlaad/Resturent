"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth";

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, loading, signIn } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    router.replace(user.role === "kitchen" ? "/admin/live-orders" : "/admin");
  }, [loading, user, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const profile = await signIn(email.trim(), password);
      toast.success(`Welcome, ${profile.name}`);
      router.replace(profile.role === "kitchen" ? "/admin/live-orders" : "/admin");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <div className="rounded-[2rem] bg-white p-8 shadow-sm ring-1 ring-brand-100">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold-500">AURELIA</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Staff sign in</h1>
        <p className="mt-2 text-sm text-ink/60">Use your Supabase email and password. Access is controlled by your profile role.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <input
            className="w-full rounded-xl border border-brand-100 px-4 py-3"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <input
            className="w-full rounded-xl border border-brand-100 px-4 py-3"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
          <button disabled={busy} className="w-full rounded-full bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60">
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
