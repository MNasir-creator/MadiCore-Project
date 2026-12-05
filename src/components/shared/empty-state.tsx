import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-control border border-dashed border-apricot-300 bg-apricot-50 p-6",
        className,
      )}
    >
      <span className="grid size-10 place-items-center rounded-full bg-paper text-teal-600 shadow-panel">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 max-w-prose text-sm text-ink-600">{description}</p>
      </div>
      {action}
    </div>
  );
}
