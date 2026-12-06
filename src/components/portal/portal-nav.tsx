"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { portals, type PortalRole } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function PortalNav({
  role,
  pathname,
  allowed,
}: {
  role: PortalRole;
  pathname: string | null;
  /** when set, only these slugs are shown (role-based admin menu) */
  allowed?: readonly string[];
}) {
  const config = portals[role];
  const items = allowed ? config.nav.filter((n) => allowed.includes(n.slug)) : config.nav;
  return (
    <nav aria-label={config.title}>
      <ul className="grid gap-0.5">
        {items.map((item) => {
          const href = `${config.base}/${item.slug}`;
          const active = pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
          const Icon = item.icon;
          return (
            <li key={item.slug}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-control px-3 py-2.5 text-[0.95rem] font-semibold text-ink-700 transition-colors hover:bg-apricot-100 hover:text-ink-900",
                  active && "bg-paper text-teal-700 shadow-panel hover:bg-paper",
                )}
              >
                <Icon className={cn("size-[1.15rem]", active ? "text-teal-600" : "text-ink-400")} aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PortalNavActive({ role, allowed }: { role: PortalRole; allowed?: readonly string[] }) {
  return <PortalNav role={role} pathname={usePathname()} allowed={allowed} />;
}

export function PortalMobileMenu({
  role,
  account,
  allowed,
}: {
  role: PortalRole;
  account?: React.ReactNode;
  allowed?: readonly string[];
}) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-expanded={open}
        aria-controls="portal-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        {open ? <X /> : <Menu />}
      </Button>
      {open ? (
        <div
          id="portal-nav"
          className="absolute inset-x-0 top-16 menu-pop border-b border-line bg-apricot-50 px-4 py-3 shadow-panel"
        >
          <PortalNav role={role} pathname={pathname} allowed={allowed} />
          {account ? <div className="mt-3 border-t border-line pt-3">{account}</div> : null}
        </div>
      ) : null}
    </>
  );
}
