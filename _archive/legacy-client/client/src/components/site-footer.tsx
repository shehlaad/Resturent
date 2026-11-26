import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-brand-100 bg-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-10 sm:grid-cols-3">
        <div>
          <p className="font-display text-xl font-bold tracking-wide">AURELIA</p>
          <p className="mt-2 text-sm text-ink/60">Seasonal flavour, warm hospitality, and live order tracking.</p>
        </div>
        <div className="text-sm">
          <p className="font-semibold">Explore</p>
          <div className="mt-2 flex flex-col gap-1 text-ink/60">
            <Link href="/menu">Menu</Link>
            <Link href="/reserve">Book a table</Link>
            <Link href="/track">Track order</Link>
            <Link href="/contact">Contact</Link>
          </div>
        </div>
        <div className="text-sm">
          <p className="font-semibold">Visit us</p>
          <p className="mt-2 text-ink/60">Old Haji Camp Road, Peshawar<br />Open daily · 12:00 – 23:00</p>
        </div>
      </div>
      <p className="pb-6 text-center text-xs text-ink/40">© {new Date().getFullYear()} AURELIA. All rights reserved.</p>
    </footer>
  );
}
