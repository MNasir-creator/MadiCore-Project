import * as React from "react";
import { cn } from "@/lib/utils";

/** Top-level container surface. Panels use the large radius; nested items use rounded-control. */
export function Panel({
  className,
  tone = "paper",
  ...props
}: React.ComponentProps<"section"> & { tone?: "paper" | "apricot" }) {
  return (
    <section
      className={cn(
        "rounded-panel border p-5 md:p-6",
        tone === "paper" ? "border-line bg-paper shadow-panel" : "border-apricot-200 bg-apricot-100",
        className,
      )}
      {...props}
    />
  );
}

export function PanelHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-4", className)}>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-ink-600">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
