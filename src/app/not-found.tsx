import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center ecg-paper px-4 py-20 text-center">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold md:text-4xl">We couldn&apos;t find that page</h1>
      <p className="mt-3 max-w-md text-ink-600">The link may be out of date, or the page may have moved.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Go to home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/find-doctor">Find a doctor</Link>
        </Button>
      </div>
    </main>
  );
}
