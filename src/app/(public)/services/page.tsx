import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Boxes, CalendarDays, FileText, MapPin, MessagesSquare, Pill, Receipt, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { DEMO_CLINICS } from "@/lib/catalog/clinics";

export const metadata: Metadata = {
  title: "Services",
  description: "Consultations, records, prescriptions, billing, pharmacy stock and secure messaging at MediCore.",
};

const services = [
  {
    icon: CalendarDays,
    title: "In-clinic consultations",
    body: "Book a time with a specialist at a MediCore clinic. Double bookings are blocked by the system, so your slot is yours.",
  },
  {
    icon: Video,
    title: "Online consultations",
    body: "Talk to your doctor from home. Joining instructions appear in your portal once a video service is configured for the clinic.",
  },
  {
    icon: FileText,
    title: "Electronic health records",
    body: "Consultation notes, diagnoses, allergies and lab reports, visible to you and the doctors treating you.",
  },
  {
    icon: Pill,
    title: "Digital prescriptions",
    body: "Doctors write and finalise prescriptions online. You download a signed PDF; it can't be changed afterwards.",
  },
  {
    icon: Receipt,
    title: "Clear billing in PKR",
    body: "Itemised invoices, payment history and remaining balance, with printable copies.",
  },
  {
    icon: MessagesSquare,
    title: "Secure messaging",
    body: "Message the doctor you have an appointment with. Nobody else can read the conversation.",
  },
  {
    icon: Bell,
    title: "Reminders",
    body: "Confirmations and reminders in the app, and by email or SMS if you choose. Messages never include medical details.",
  },
  {
    icon: Boxes,
    title: "Pharmacy stock",
    body: "The clinic tracks every medicine batch and expiry date so what you're given is in date.",
  },
];

export default function ServicesPage() {
  return (
    <>
      <PageHeader
        title="Services"
        lead="Everything a community clinic visit involves, from booking to billing, handled in one system."
      />
      <div className="container-page py-14">
        <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <li key={s.title}>
              <s.icon className="size-6 text-teal-600" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold">{s.title}</h2>
              <p className="mt-1.5 text-[0.95rem] text-ink-600">{s.body}</p>
            </li>
          ))}
        </ul>

        <section aria-labelledby="locations-heading" className="mt-16 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 id="locations-heading" className="text-2xl font-bold">
              Where we see patients
            </h2>
            <p className="mt-2 max-w-sm text-ink-600">
              These are demonstration locations for this academic project, identified by area only.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {DEMO_CLINICS.map((c) => (
              <li key={c.slug} className="rounded-panel border border-apricot-200 bg-apricot-100 p-5">
                <MapPin className="size-5 text-teal-600" aria-hidden="true" />
                <p className="mt-3 font-bold">{c.city}</p>
                <p className="text-ink-600">{c.area}</p>
                <Badge className="mt-3">Demo location</Badge>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-16 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/find-doctor">Find a doctor</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/contact">Ask a question</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
