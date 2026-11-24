"use client";

import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/auth";
import { useCartStore } from "@/store/cart";
import { WhatsAppFloat } from "@/components/whatsapp-float";

export function Providers({ children }: { children: ReactNode }) {
  const load = useAuthStore((state) => state.load);
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    void load();
    void useCartStore.persist.rehydrate();

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) setUser(null);
      else void load();
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, [load, setUser]);

  return (
    <>
      {children}
      <WhatsAppFloat />
      <Toaster position="top-right" richColors closeButton />
    </>
  );
}
