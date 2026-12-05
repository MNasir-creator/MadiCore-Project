import type { Metadata } from "next";
import { Siren } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ContactForm } from "./contact-form";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about appointments, billing or joining MediCore as a doctor.",
};

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Contact us"
        lead="Questions about appointments, billing or joining as a doctor. We reply within two working days."
      />
      <div className="container-page grid gap-12 py-14 lg:grid-cols-[1.2fr_0.8fr]">
        <ContactForm />
        <aside className="grid content-start gap-6">
          <div className="rounded-panel border border-coral-600/25 bg-coral-50 p-5">
            <Siren className="size-6 text-coral-600" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold">Need help right now?</h2>
            <p className="mt-1 text-sm">This form isn&apos;t monitored around the clock. For emergencies, call:</p>
            <ul className="mt-3 grid gap-1.5">
              {siteConfig.emergencyNumbers.map((n) => (
                <li
                  key={n.value}
                  className="flex items-baseline justify-between gap-4 border-b border-coral-600/15 pb-1.5"
                >
                  <span className="text-sm">{n.label}</span>
                  <a href={`tel:${n.value}`} className="font-display text-xl font-bold text-coral-600">
                    {n.value}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-sm text-ink-600">
            <h2 className="text-base font-bold text-ink-900">Please don&apos;t send medical details here</h2>
            <p className="mt-1">
              Once you have an appointment, message your doctor securely from your patient portal instead.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
