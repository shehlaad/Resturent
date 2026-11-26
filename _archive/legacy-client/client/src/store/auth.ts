"use client";

import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import type { AppProfile, AppRole } from "@/lib/types";

interface AuthState {
  user: AppProfile | null;
  loading: boolean;
  load: () => Promise<void>;
  setUser: (user: AppProfile | null) => void;
  signIn: (email: string, password: string) => Promise<AppProfile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

async function fetchProfile(userId: string, email: string): Promise<AppProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, name, email, phone, role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.warn("AURELIA: could not load profile", error.message);
    return {
      id: userId,
      name: email.split("@")[0] ?? "User",
      email,
      phone: "",
      role: "customer",
    };
  }

  if (!data) return null;
  const row = data as Record<string, unknown>;
  const role = String(row.role ?? "customer") as AppRole;
  return {
    id: String(row.id),
    name: String(row.full_name || row.name || email.split("@")[0] || "User"),
    email: String(row.email || email),
    phone: String(row.phone ?? ""),
    role: role === "admin" || role === "kitchen" ? role : "customer",
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: true,

  setUser: (user) => set({ user, loading: false }),

  load: async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session?.user) {
        set({ user: null, loading: false });
        return;
      }
      const profile = await fetchProfile(session.user.id, session.user.email ?? "");
      set({ user: profile, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },

  refreshProfile: async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session?.user) return;
    const profile = await fetchProfile(session.user.id, session.user.email ?? "");
    set({ user: profile, loading: false });
  },

  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const authUser = data.user;
    if (!authUser) throw new Error("No user returned from Supabase.");
    const profile = await fetchProfile(authUser.id, authUser.email ?? email);
    if (!profile) throw new Error("No profile found for this account.");
    set({ user: profile, loading: false });
    return profile;
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, loading: false });
  },
}));
