import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { findNavItem, type PortalRole } from "@/lib/navigation";

export function PortalHeading({ title, lead, action }: { title: string; lead?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {lead ? <p className="mt-1.5 max-w-prose text-ink-600">{lead}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Honest placeholder for screens whose data layer arrives in a later phase. */
export function PortalSectionPending({ role, slug }: { role: PortalRole; slug: string }) {
  const item = findNavItem(role, slug);
  if (!item) return null;
  return (
    <>
      <PortalHeading title={item.label} lead={item.description} />
      <EmptyState
        icon={item.icon ?? Construction}
        title="Not connected yet"
        description={`This screen goes live in build phase ${item.phase}, once it is connected to the clinic database. Until then it shows no data rather than sample data.`}
      />
    </>
  );
}

export function PreviewBanner({ role }: { role: PortalRole }) {
  return (
    <p className="mb-6 rounded-control border border-apricot-200 bg-apricot-100 px-4 py-2.5 text-sm text-apricot-700">
      Interface preview. Sign-in protection for the {role} portal is added in phase 2, so this screen shows no personal
      data.
    </p>
  );
}
