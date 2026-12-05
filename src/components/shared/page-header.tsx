import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  lead,
  children,
  className,
}: {
  title: string;
  lead?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-b border-line bg-apricot-50", className)}>
      <div className="container-page py-12 md:py-16">
        <h1 className="max-w-3xl text-3xl font-bold md:text-4xl">{title}</h1>
        {lead ? <p className="mt-4 max-w-2xl text-lg text-ink-600">{lead}</p> : null}
        {children}
      </div>
    </div>
  );
}
