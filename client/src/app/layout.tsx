import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CartDrawer } from "@/components/cart-drawer";

export const metadata: Metadata = {
  title: {
    default: "AURELIA | Fine Dining",
    template: "%s | AURELIA",
  },
  description:
    "AURELIA — seasonal Pakistani and continental cuisine, live order tracking, and warm hospitality.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <Providers>
          <SiteHeader />
          {children}
          <SiteFooter />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
