import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const styles = {
  error: { box: "border-coral-600/25 bg-coral-50 text-coral-600", Icon: CircleAlert },
  success: { box: "border-pulse-500/30 bg-pulse-50 text-pulse-700", Icon: CircleCheck },
  info: { box: "border-apricot-200 bg-apricot-100 text-apricot-700", Icon: Info },
} as const;

export function FormAlert({
  tone,
  children,
  className,
}: {
  tone: keyof typeof styles;
  children: React.ReactNode;
  className?: string;
}) {
  const { box, Icon } = styles[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex alert-in gap-2.5 rounded-control border px-4 py-3 text-sm", box, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
