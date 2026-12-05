import Link from "next/link";
import {
  CalendarCheck2,
  FileLock2,
  HeartPulse,
  KeyRound,
  LayoutDashboard,
  ScrollText,
  Stethoscope,
  UserRound,
  Video,
} from "lucide-react";
import { PulseBackdrop } from "@/components/brand/pulse-backdrop";
import { Button } from "@/components/ui/button";
import { ConcernSearch } from "@/components/shared/concern-search";
import { SPECIALIZATIONS } from "@/lib/catalog/specializations";

const audiences = [
  {
    icon: UserRound,
    title: "Patients",
    body: "Find a specialist, book a visit in the clinic or online, and keep records, prescriptions and invoices together.",
    href: "/register",
    cta: "Create patient account",
  },
  {
    icon: Stethoscope,
    title: "Doctors",
    body: "Manage your calendar, write consultation notes and prescriptions, and message your patients securely.",
    href: "/register/doctor",
    cta: "Apply to join",
  },
  {
    icon: LayoutDashboard,
    title: "Clinic team",
    body: "Verify doctors, run billing, track medicine stock by batch and expiry, and see how the clinic is doing.",
    href: "/services",
    cta: "See clinic tools",
  },
];

const steps = [
  {
    title: "Describe what's wrong",
    body: "Type a concern in your own words. We suggest the kind of specialist who usually helps.",
  },
  {
    title: "Choose a doctor and a time",
    body: "Compare qualifications, fees and next availability, then pick in-clinic or online.",
  },
  { title: "Have your consultation", body: "Visit the clinic in Islamabad or Rawalpindi, or join online from home." },
  {
    title: "Keep everything in one place",
    body: "Your notes, prescription and invoice arrive in your portal, ready to download.",
  },
];

const safeguards = [
  {
    icon: KeyRound,
    title: "Only you and your doctors",
    body: "Access rules are enforced by the database itself, not just the screen you're looking at.",
  },
  {
    icon: FileLock2,
    title: "Private documents",
    body: "Reports and prescriptions sit in private storage and open through links that expire in a minute.",
  },
  {
    icon: ScrollText,
    title: "Every access recorded",
    body: "Sensitive actions are written to an audit log that ordinary accounts can't edit.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero: a full-width heartbeat sweeps behind the content */}
      <section className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_90%_70%_at_50%_0%,var(--color-sun-50),transparent_70%),linear-gradient(to_bottom,var(--color-paper),var(--color-apricot-50))]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 ecg-grid-fade" />
        <div
          aria-hidden="true"
          className="absolute -top-40 left-1/2 -z-10 size-[42rem] -translate-x-1/2 rounded-full bg-sun-100/60 blur-3xl"
        />
        <PulseBackdrop className="-z-10" />
        {/* soft haze keeps the text readable where the trace passes behind it */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[8%] -z-5 mx-auto h-[62%] max-w-4xl bg-[radial-gradient(ellipse_closest-side,rgb(255_255_255/0.88),rgb(255_255_255/0.6)_55%,transparent)]"
        />

        <div className="container-page flex min-h-[40rem] flex-col items-center pt-16 pb-10 text-center md:min-h-[46rem] md:pt-24">
          <p className="inline-flex items-center gap-2 rounded-full border border-sun-100 bg-paper/80 px-3.5 py-1.5 text-sm font-semibold text-sun-700 shadow-panel backdrop-blur-md">
            <HeartPulse className="size-4 text-sun-500" aria-hidden="true" /> Serving Islamabad and Rawalpindi
          </p>
          <h1 className="mt-6 max-w-4xl text-4xl font-extrabold text-balance md:text-6xl md:leading-[1.05]">
            Your clinic,{" "}
            <span className="bg-gradient-to-r from-sun-600 via-sun-500 to-sun-300 bg-clip-text text-transparent">
              connected
            </span>{" "}
            from first symptom to follow-up.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-pretty text-ink-600 md:text-xl">
            Find the right specialist, book an in-person or online consultation, and keep your records, prescriptions
            and invoices in one secure place.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="shadow-lift">
              <Link href="/find-doctor">Find a doctor</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-paper/85 backdrop-blur-md">
              <Link href="/register">Create patient account</Link>
            </Button>
          </div>

          <dl className="mt-auto grid w-full max-w-xl grid-cols-3 divide-x divide-sun-100 rounded-panel border border-sun-100 bg-paper/70 py-4 shadow-panel backdrop-blur-md">
            {[
              ["Specialties", SPECIALIZATIONS.length],
              ["Cities", 2],
              ["Visit types", 2],
            ].map(([label, value]) => (
              <div key={label} className="px-4">
                <dt className="text-sm text-ink-600">{label}</dt>
                <dd className="font-display text-3xl font-bold text-ink-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 hidden text-xs text-ink-600 sm:block">
            Move your pointer across the page and watch the heart rate respond.
          </p>
        </div>
      </section>

      {/* Concern search */}
      <section aria-labelledby="concern-heading" className="border-y border-apricot-200 bg-apricot-100">
        <div className="container-page grid gap-6 py-12 md:py-14 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div>
            <h2 id="concern-heading" className="text-2xl font-bold md:text-3xl">
              What health concern would you like help with?
            </h2>
            <p className="mt-3 max-w-md text-ink-600">
              We point you to the kind of doctor who usually treats it. This isn&apos;t a diagnosis, and it isn&apos;t
              for emergencies.
            </p>
          </div>
          <ConcernSearch action="/match" submitLabel="Match me" />
        </div>
      </section>

      {/* Audiences */}
      <section aria-labelledby="audience-heading" className="container-page py-16 md:py-20">
        <h2 id="audience-heading" className="max-w-2xl text-2xl font-bold md:text-3xl">
          One platform, with a separate space for each person in the room.
        </h2>
        <div className="mt-10 grid divide-y divide-line border-y border-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {audiences.map((a) => (
            <div key={a.title} className="py-7 md:px-7 md:first:pl-0 md:last:pr-0">
              <a.icon className="size-7 text-teal-600" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-bold">{a.title}</h3>
              <p className="mt-2 text-ink-600">{a.body}</p>
              <Link href={a.href} className="mt-4 inline-block font-semibold text-teal-600 hover:underline">
                {a.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section aria-labelledby="steps-heading" className="bg-apricot-50">
        <div className="container-page grid gap-10 py-16 md:py-20 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 id="steps-heading" className="text-2xl font-bold md:text-3xl">
              How a visit works
            </h2>
            <p className="mt-3 max-w-sm text-ink-600">
              Choose the clinic when you need an examination. Choose online when a conversation is enough.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 shadow-panel">
                <CalendarCheck2 className="size-4 text-teal-600" aria-hidden="true" /> In-person
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 shadow-panel">
                <Video className="size-4 text-teal-600" aria-hidden="true" /> Online
              </span>
            </div>
          </div>
          <ol className="relative grid gap-8 border-l-2 border-apricot-300 pl-8">
            {steps.map((s, i) => (
              <li key={s.title} className="relative">
                <span
                  className="absolute top-0 -left-[2.95rem] grid size-9 place-items-center rounded-full border-2 border-apricot-300 bg-paper font-display font-bold text-teal-700"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <h3 className="text-lg font-bold">{s.title}</h3>
                <p className="mt-1 max-w-prose text-ink-600">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Safeguards */}
      <section aria-labelledby="safe-heading" className="container-page py-16 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 id="safe-heading" className="text-2xl font-bold md:text-3xl">
              Your records stay yours.
            </h2>
            <p className="mt-3 max-w-sm text-ink-600">
              Health information is personal. MediCore is built so that a mistake in one screen can&apos;t expose it.
            </p>
            <Link href="/privacy" className="mt-4 inline-block font-semibold text-teal-600 hover:underline">
              Read the privacy policy
            </Link>
          </div>
          <ul className="grid gap-6 sm:grid-cols-3">
            {safeguards.map((s) => (
              <li key={s.title}>
                <s.icon className="size-6 text-pulse-700" aria-hidden="true" />
                <h3 className="mt-3 font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-ink-600">{s.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Doctor CTA */}
      <section className="container-page pb-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-panel bg-teal-700 px-6 py-10 text-white md:flex-row md:items-center md:px-10">
          <div>
            <h2 className="text-2xl font-bold text-white">Are you a doctor in Islamabad or Rawalpindi?</h2>
            <p className="mt-2 max-w-xl text-teal-50">
              Apply with your licence and qualifications. Our team verifies every application before a profile goes
              live.
            </p>
          </div>
          <Button asChild size="lg" className="bg-paper text-teal-700 hover:bg-apricot-100">
            <Link href="/register/doctor">Apply to join</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
