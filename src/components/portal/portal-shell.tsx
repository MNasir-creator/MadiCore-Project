import { Suspense } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { portals, type PortalRole } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { PortalMobileMenu, PortalNav, PortalNavActive } from "./portal-nav";
import { AdminMobileMenu, AdminNav } from "./admin-nav";

const accent: Record<PortalRole, string> = {
  patient: "bg-teal-50 text-teal-700",
  doctor: "bg-pulse-50 text-pulse-700",
  admin: "bg-apricot-100 text-apricot-700",
};

export function PortalShell({
  role,
  account,
  children,
}: {
  role: PortalRole;
  account?: React.ReactNode;
  children: React.ReactNode;
}) {
  const config = portals[role];
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-apricot-50 px-4 py-5 lg:flex">
        <Logo href={`${config.base}/dashboard`} className="px-2" />
        <p className={cn("mx-2 mt-4 mb-5 w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", accent[role])}>
          {config.title}
        </p>
        {role === "admin" ? (
          <Suspense fallback={<PortalNav role={role} pathname={null} allowed={["dashboard"]} />}>
            <AdminNav />
          </Suspense>
        ) : (
          <Suspense fallback={<PortalNav role={role} pathname={null} />}>
            <PortalNavActive role={role} />
          </Suspense>
        )}
        <div className="mt-auto pt-6">{account}</div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
        <Logo href={`${config.base}/dashboard`} />
        <Suspense
          fallback={
            <Button variant="ghost" size="icon" aria-label="Open menu" disabled>
              <Menu />
            </Button>
          }
        >
          {role === "admin" ? (
            <AdminMobileMenu account={account} />
          ) : (
            <PortalMobileMenu role={role} account={account} />
          )}
        </Suspense>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main" className="flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
