import { FlaskConical, Siren } from "lucide-react";
import { cn } from "@/lib/utils";

export const SYNTHETIC_DOCTOR_NOTICE = "Synthetic demonstration profile — not a real healthcare professional.";
export const ILLUSTRATIVE_METRICS_NOTICE = "Illustrative demonstration data — not actual clinical outcomes.";

export function DemoNotice({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-control bg-apricot-100 px-3 py-2 text-sm text-apricot-700",
        className,
      )}
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children ?? SYNTHETIC_DOCTOR_NOTICE}</span>
    </p>
  );
}

export function EmergencyNotice({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn("flex gap-3 rounded-control border border-coral-600/25 bg-coral-50 p-4 text-ink-900", className)}
    >
      <Siren className="mt-0.5 size-5 shrink-0 text-coral-600" aria-hidden="true" />
      <p className="text-sm">
        <strong className="text-coral-600">Chest pain, trouble breathing, signs of stroke or heavy bleeding?</strong>{" "}
        Don&apos;t wait for an appointment. Call <strong>1122</strong> or go to the nearest emergency department now.
      </p>
    </div>
  );
}
