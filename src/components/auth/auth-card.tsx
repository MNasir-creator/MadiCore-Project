import { cn } from "@/lib/utils";

export function AuthCard({
  title,
  lead,
  children,
  footer,
  wide,
}: {
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn("w-full", wide ? "max-w-2xl" : "max-w-md")}>
      <div className="rounded-panel border border-line bg-paper p-6 shadow-panel md:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        {lead ? <div className="mt-2 text-ink-600">{lead}</div> : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? <div className="mt-5 text-center text-sm text-ink-600">{footer}</div> : null}
    </div>
  );
}

/** Shown after a valid submit while Supabase Auth is not yet connected (Phase 2). */
export function AuthPendingNotice({ action }: { action: string }) {
  return (
    <p role="status" className="rounded-control bg-apricot-100 px-4 py-3 text-sm text-apricot-700">
      Your details are valid, but {action} isn&apos;t connected yet. Accounts are switched on in the next build phase.
    </p>
  );
}
