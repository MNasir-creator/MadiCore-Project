import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { markAllNotificationsRead } from "../actions";
import { PortalHeading } from "@/components/portal/portal-page";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { formatClinicDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getMyNotifications } from "@/services/patients/queries";

export const metadata: Metadata = { title: "Notifications" };

export default async function PatientNotificationsPage() {
  const items = await getMyNotifications();
  const unread = items.filter((n) => !n.is_read).length;

  return (
    <>
      <PortalHeading
        title="Notifications"
        lead={unread > 0 ? `${unread} unread` : "You're all caught up."}
        action={
          unread > 0 ? (
            <form action={markAllNotificationsRead}>
              <Button type="submit" variant="outline">
                Mark all as read
              </Button>
            </form>
          ) : null
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Booking confirmations and reminders will appear here."
        />
      ) : (
        <ul className="grid gap-2">
          {items.map((n) => (
            <li
              key={n.id}
              className={cn(
                "flex items-start gap-3 rounded-control border px-4 py-3",
                n.is_read ? "border-line bg-paper" : "border-teal-100 bg-teal-50",
              )}
            >
              <span
                aria-hidden="true"
                className={cn("mt-2 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-teal-600")}
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {n.title}
                  {!n.is_read ? <span className="sr-only"> (unread)</span> : null}
                </p>
                <p className="text-sm text-ink-700">{n.message}</p>
                <p className="mt-0.5 text-xs text-ink-600">{formatClinicDateTime(n.created_at)}</p>
              </div>
              {n.link_path ? (
                <Link href={n.link_path} className="shrink-0 text-sm font-semibold text-teal-600 hover:underline">
                  View
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
