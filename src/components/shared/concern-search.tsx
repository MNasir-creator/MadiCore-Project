import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CONCERNS } from "@/lib/catalog/concerns";
import { cn } from "@/lib/utils";

/** Free-text concern search that submits to /find-doctor, plus quick concern links. */
export function ConcernSearch({
  defaultValue,
  activeConcern,
  limit = 8,
  className,
}: {
  defaultValue?: string;
  activeConcern?: string;
  limit?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      <Form action="/find-doctor" className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="concern-q" className="sr-only">
          Describe your health concern
        </label>
        <Input
          id="concern-q"
          name="q"
          defaultValue={defaultValue}
          placeholder="For example: recurring headaches, knee pain, child's fever"
          className="h-13 sm:flex-1"
          autoComplete="off"
        />
        <Button type="submit" size="lg">
          <Search aria-hidden="true" /> Find doctors
        </Button>
      </Form>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Common concerns">
        {CONCERNS.slice(0, limit).map((c) => (
          <li key={c.slug}>
            <Link
              href={`/find-doctor?concern=${c.slug}`}
              aria-current={activeConcern === c.slug ? "true" : undefined}
              className={cn(
                "inline-flex rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm font-semibold text-ink-700 transition-colors hover:border-teal-600 hover:text-teal-700",
                activeConcern === c.slug && "border-teal-600 bg-teal-50 text-teal-700",
              )}
            >
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
