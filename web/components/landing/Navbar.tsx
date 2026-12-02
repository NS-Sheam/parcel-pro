"use client";

import { useState } from "react";
import { Menu, Package, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "How It Works", href: "#how-it-works" },
  { label: "Rates", href: "#rates" },
  { label: "Branches", href: "#branches" },
  { label: "Support", href: "#support" },
] as const;

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <a
          href="#"
          className="flex items-center gap-2.5 rounded-lg text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Package className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              ParcelPro
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              Bangla Express Courier
            </span>
          </span>
        </a>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-emerald-700"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <a
            href="#tracking"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
          >
            Track Parcel
          </a>
          <a
            href="#rates"
            className={cn(
              buttonVariants({ variant: "default", size: "lg" }),
              "bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            View Rates
          </a>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="md:hidden"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-border bg-background px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-2" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-2.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
              <a
                href="#tracking"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
              >
                Track Parcel
              </a>
              <a
                href="#rates"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "w-full bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                View Rates
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
