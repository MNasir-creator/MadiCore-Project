import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils";

/** A dashboard panel that shows its empty state until real data is connected. */
export function DashboardPanel({
  title,
  description,
  icon: Icon,
  empty,
  href,
  linkLabel,
  className,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  empty: string;
  href?: string;
  linkLabel?: string;
  className?: string;
}) {
  return (
    <Panel className={cn("flex flex-col", className)}>
      <PanelHeader
        title={title}
        description={description}
        action={
          href ? (
            <Link href={href} className="shrink-0 text-sm font-semibold text-teal-600 hover:underline">
              {linkLabel ?? "View all"}
            </Link>
          ) : null
        }
      />
      <div className="flex flex-1 items-center gap-3 rounded-control bg-apricot-50 px-4 py-5 text-sm text-ink-600">
        <Icon className="size-5 shrink-0 text-apricot-700" aria-hidden="true" />
        <p>{empty}</p>
      </div>
    </Panel>
  );
}

/** Metric tile. `value` stays null until the aggregate query exists — never a made-up number. */
export function MetricTile({ label, value, hint }: { label: string; value: number | string | null; hint?: string }) {
  return (
    <div className="rounded-control border border-line bg-paper px-4 py-3.5">
      <p className="text-sm text-ink-600">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tabular-nums">
        {value ?? (
          <span className="text-ink-400" aria-label="No data yet">
            —
          </span>
        )}
      </p>
      {hint ? <p className="mt-0.5 text-xs text-ink-600">{hint}</p> : null}
    </div>
  );
}
