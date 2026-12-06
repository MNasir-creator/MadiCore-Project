"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicNav } from "@/lib/site";
import { cn } from "@/lib/utils";

const isActive = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

export function PublicNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex items-center gap-1">
      {publicNav.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "nav-underline block rounded-control px-3 py-2 text-[0.95rem] font-semibold text-ink-700 transition-colors hover:text-teal-700",
                active && "text-teal-700",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function PublicNavLinksActive() {
  return <PublicNavLinks pathname={usePathname()} />;
}

export function MobileMenu({ portalHref = null }: { portalHref?: string | null }) {
  const pathname = usePathname();
  // Remember which page the menu was opened on; navigating away closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        {open ? <X /> : <Menu />}
      </Button>
      {open ? (
        <nav
          id="mobile-nav"
          aria-label="Main"
          className="absolute inset-x-0 top-16 menu-pop border-y border-line bg-paper shadow-panel md:hidden"
        >
          <ul className="grid gap-1 px-5 py-3">
            {publicNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className="block rounded-control px-3 py-3 font-semibold hover:bg-apricot-100 aria-[current=page]:text-teal-600"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="mt-2 grid grid-cols-2 gap-2">
              {portalHref ? (
                <Button asChild className="col-span-2">
                  <Link href={portalHref}>My portal</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline">
                    <Link href="/login">Sign in</Link>
                  </Button>
                  <Button asChild>
                    <Link href="/find-doctor">Book a visit</Link>
                  </Button>
                  <Link
                    href="/register"
                    className="col-span-2 py-1 text-center text-sm font-semibold text-teal-700 hover:underline"
                  >
                    Create an account
                  </Link>
                </>
              )}
            </li>
          </ul>
        </nav>
      ) : null}
    </>
  );
}
