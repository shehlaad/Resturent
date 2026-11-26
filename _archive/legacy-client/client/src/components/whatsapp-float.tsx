"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { getSiteSettings } from "@/lib/data";

const FALLBACK_NUMBER = "923001234567";

export function WhatsAppFloat() {
  const [number, setNumber] = useState(FALLBACK_NUMBER);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    getSiteSettings()
      .then((settings) => {
        const raw = String(settings.whatsapp_number ?? "").replace(/[^0-9]/g, "");
        if (mounted && raw) setNumber(raw);
        if (mounted) setOpen(settings.restaurant_open !== false);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const href = `https://wa.me/${number}?text=${encodeURIComponent("Hello AURELIA, I'd like to place an order.")}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Order on WhatsApp"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
    >
      <MessageCircle size={18} aria-hidden />
      <span className="hidden sm:inline">{open ? "Order on WhatsApp" : "Message us"}</span>
    </a>
  );
}
