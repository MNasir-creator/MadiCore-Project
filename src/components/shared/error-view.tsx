"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Phase 9: forward to the observability provider (no personal data in the payload).
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-2xl font-bold">Something went wrong on this page</h1>
      <p className="text-ink-600">
        The page didn&apos;t load completely. Try again. If it keeps happening, contact the clinic and quote the
        reference below.
      </p>
      {error.digest ? (
        <p className="rounded-control bg-apricot-100 px-3 py-1.5 text-sm text-apricot-700">Reference: {error.digest}</p>
      ) : null}
      <Button onClick={reset}>
        <RotateCcw aria-hidden="true" /> Try again
      </Button>
    </div>
  );
}
