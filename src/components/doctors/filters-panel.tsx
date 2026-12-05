"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Filters stay open on large screens; on phones they collapse behind a toggle. */
export function FiltersPanel({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <aside aria-labelledby="filters-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="filters-heading" className="text-lg font-bold">
          Filters
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="lg:hidden"
          aria-expanded={open}
          aria-controls="filters-body"
          onClick={() => setOpen((v) => !v)}
        >
          <SlidersHorizontal aria-hidden="true" />
          {open ? "Hide filters" : activeCount > 0 ? `Show filters (${activeCount})` : "Show filters"}
        </Button>
      </div>
      <div id="filters-body" className={cn("lg:block", open ? "block" : "hidden")}>
        {children}
      </div>
    </aside>
  );
}
