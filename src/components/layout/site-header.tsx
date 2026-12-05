import Link from "next/link";
import { Suspense } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { MobileMenu, PublicNavLinks, PublicNavLinksActive } from "./site-nav";
import { signOut } from "@/app/(auth)/actions";
import { getAuthContext } from "@/lib/auth/session";
import { homePathFor } from "@/lib/auth/redirects";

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
          <Suspense fallback={<GuestActions />}>
            <AccountActions />
          </Suspense>
        </div>
        <Suspense
          fallback={
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" disabled>
              <Menu />
            </Button>
          }
        >
          <MobileMenuWithSession />
        </Suspense>
      </div>
    </header>
  );
}

function GuestActions() {
  return (
    <>
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/register">Create account</Link>
      </Button>
    </>
  );
}

/** Reads the session (request-time), so it streams in behind Suspense. */
async function AccountActions() {
  const ctx = await getAuthContext();
  if (!ctx) return <GuestActions />;
  return (
    <>
      <form action={signOut}>
        <Button type="submit" variant="ghost" size="sm">
          Sign out
        </Button>
      </form>
      <Button asChild size="sm">
        <Link href={homePathFor(ctx)}>My portal</Link>
      </Button>
    </>
  );
}

async function MobileMenuWithSession() {
  const ctx = await getAuthContext();
  return <MobileMenu portalHref={ctx ? homePathFor(ctx) : null} />;
}
