import Link from "next/link";
import { Suspense } from "react";
import { Menu, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { MobileMenu, PublicNavLinks, PublicNavLinksActive } from "./site-nav";
import { signOut } from "@/app/(auth)/actions";
import { getAuthContext } from "@/lib/auth/session";
import { homePathFor } from "@/lib/auth/redirects";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-paper/85 backdrop-blur-md">
      <div className="relative container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden md:block">
          <Suspense fallback={<PublicNavLinks pathname={null} />}>
            <PublicNavLinksActive />
          </Suspense>
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <EmergencyCall />
          <Suspense fallback={<GuestActions />}>
            <AccountActions />
          </Suspense>
        </div>
        <a
          href="tel:1122"
          className="ml-auto grid size-10 place-items-center rounded-full border border-coral-600/25 bg-coral-50 text-coral-600 md:hidden"
          aria-label="Emergency: call 1122"
        >
          <Phone className="size-4" aria-hidden="true" />
        </a>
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
      {/* hairline in the heartbeat's orange, fading out at both ends */}
      <div
        aria-hidden="true"
        className="h-px bg-[linear-gradient(to_right,transparent,var(--color-line)_15%,var(--color-sun-300)_50%,var(--color-line)_85%,transparent)]"
      />
    </header>
  );
}

function EmergencyCall() {
  return (
    <a
      href="tel:1122"
      className="mr-1 inline-flex items-center gap-1.5 rounded-full border border-coral-600/25 bg-coral-50 px-3 py-1.5 text-sm font-semibold text-coral-600 transition-colors hover:bg-[#f9dcd8] lg:mr-2"
    >
      <Phone className="size-3.5" aria-hidden="true" />
      <span className="hidden lg:inline">Emergency</span> 1122
    </a>
  );
}

function GuestActions() {
  return (
    <>
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/find-doctor">Book a visit</Link>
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
