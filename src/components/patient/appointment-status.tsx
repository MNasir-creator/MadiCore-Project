import { Badge } from "@/components/ui/badge";

const STATUS: Record<string, { label: string; tone: "teal" | "success" | "danger" | "neutral" | "outline" }> = {
  pending: { label: "Awaiting confirmation", tone: "neutral" },
  confirmed: { label: "Confirmed", tone: "teal" },
  checked_in: { label: "Checked in", tone: "teal" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  no_show: { label: "Missed", tone: "outline" },
};

export function AppointmentStatus({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: "outline" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
