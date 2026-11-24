/* AURELIA — browser Supabase client.
   Only the anon/publishable key is ever read. No service_role key exists here.
   VITE_* names are supported for compatibility; Next.js requires NEXT_PUBLIC_*
   to expose a value to the browser. */
import { createClient } from "@supabase/supabase-js";

const url =
  process.env.VITE_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "";

const anonKey =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "";

export const isSupabaseConfigured = Boolean(url && anonKey);

if (!isSupabaseConfigured && typeof window !== "undefined") {
  console.warn(
    "AURELIA: Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or the NEXT_PUBLIC_ equivalents) to client/.env.local.",
  );
}

export const supabase = createClient(
  url || "https://placeholder.supabase.co",
  anonKey || "public-anon-placeholder",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    realtime: {
      params: { eventsPerSecond: 10 },
    },
  },
);
