"use client";

/**
 * Phase 1 smoke-test page.
 * It proves that Tailwind tokens compile, Framer Motion runs in the browser,
 * and the browser can reach the Express API across origins (CORS + credentials).
 */
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
type ApiState = "checking" | "online" | "offline";

const statusStyles: Record<ApiState, string> = {
  checking: "bg-amber-100 text-amber-800",
  online: "bg-emerald-100 text-emerald-800",
  offline: "bg-rose-100 text-rose-800",
};

export function PhaseOneShowcase() {
  const reduceMotion = useReducedMotion();
  const [apiState, setApiState] = useState<ApiState>("checking");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/health`, { signal: controller.signal, credentials: "include" })
      .then((response) => setApiState(response.ok ? "online" : "offline"))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setApiState("offline");
      });
    return () => controller.abort();
  }, []);

  // prefers-reduced-motion: skip entrance animations entirely.
  const entrance = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: "easeOut" as const },
        };

  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-brand-600 font-display text-lg font-bold text-cream">
            S&S
          </span>
          <span className="font-display text-xl font-semibold">Saffron &amp; Stone</span>
        </div>
        <span className="rounded-full border border-brand-100 bg-white px-4 py-2 text-sm text-brand-700">
          Phase 1 · Foundation
        </span>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 md:grid-cols-2">
        <motion.div {...entrance(0.05)}>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-gold-500">
            Now open for dinner
          </p>
          <h1 className="font-display text-5xl leading-tight sm:text-6xl">
            Good food, <span className="text-brand-600">made slowly.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/70">
            Seasonal plates, wood-fired favourites, and a warm table waiting for you.
            The full menu and ordering experience arrive in the next phases.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button className="rounded-full bg-brand-600 px-7 py-3 font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700">
              Explore the menu
            </button>
            <span
              className={`rounded-full px-4 py-2 text-sm font-medium ${statusStyles[apiState]}`}
              aria-live="polite"
            >
              API: {apiState}
            </span>
          </div>
        </motion.div>

        <motion.div
          {...entrance(0.2)}
          className="relative mx-auto grid aspect-square w-full max-w-md place-items-center"
        >
          <div className="absolute inset-6 rounded-full bg-gradient-to-br from-gold-400/40 to-brand-100" />
          <div className="absolute inset-12 rounded-full border-8 border-white/70 bg-white/40 shadow-inner" />
          <motion.div
            aria-hidden
            animate={reduceMotion ? undefined : { rotate: [0, 6, -6, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="relative text-8xl"
          >
            🍝
          </motion.div>
        </motion.div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-6 pb-24 sm:grid-cols-3">
        {[
          { title: "Browse", body: "Categories, search, and filters." },
          { title: "Order", body: "Cart, coupons, and secure payment." },
          { title: "Track", body: "Live status from kitchen to table." },
        ].map((feature, index) => (
          <motion.article
            key={feature.title}
            {...entrance(0.1 * index + 0.3)}
            className="rounded-3xl border border-brand-100 bg-white p-7 shadow-sm"
          >
            <h2 className="font-display text-xl">{feature.title}</h2>
            <p className="mt-2 text-ink/60">{feature.body}</p>
          </motion.article>
        ))}
      </section>

      <footer className="border-t border-brand-100 py-8 text-center text-sm text-ink/50">
        Foundation ready — database models, APIs, and pages come next.
      </footer>
    </main>
  );
}
