import Link from "next/link";
import { Suspense } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { MobileMenu, PublicNavLinks, PublicNavLinksActive } from "./site-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur-md">
      <div className="relative container-page flex h-16 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Main" className="hidden md:block">
          <Suspense fallback={<PublicNavLinks pathname={null} />}>
            <PublicNavLinksActive />
          </Suspense>
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/register">Create account</Link>
          </Button>
        </div>
        <Suspense
          fallback={
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" disabled>
              <Menu />
            </Button>
          }
        >
          <MobileMenu />
        </Suspense>
      </div>
    </header>
  );
}
